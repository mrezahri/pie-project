// Break schedule expansion.
//
// The original backend exposed a Postgres view (`upcoming_breaks`) that
// expanded the weekday schedule rows into concrete break instances for the
// next 14 days in Africa/Casablanca. This module reproduces that view in
// TypeScript with the same deterministic break IDs (md5 of "label:day"
// formatted as a UUID) so orders keep a stable reference to each break.

import { createHash } from "node:crypto";
import { getDb } from "./db";

export type BreakRow = {
  id: string;
  group_id: string;
  starts_at: string;
  ends_at: string;
  label: string;
  active: boolean;
};

const TIME_ZONE = "Africa/Casablanca";
const DAYS_AHEAD = 14;

type ScheduleRow = {
  group_id: string;
  weekday: number;
  starts_at: string;
  ends_at: string;
  label: string;
};

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hour12: false,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hour12: false,
  hour: "2-digit",
  minute: "2-digit",
});

function zonedDayParts(date: Date): { year: number; month: number; day: number } {
  const parts = dateFormatter.formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? "0");
  return { year: get("year"), month: get("month"), day: get("day") };
}

/**
 * Offset (ms) between UTC and wall-clock time in Africa/Casablanca at the
 * given instant: wallClockAsUtc - truncatedUtc. Used to convert a local
 * wall-clock time into the matching UTC timestamp.
 */
function tzOffsetMs(utcMs: number): number {
  const { year, month, day } = zonedDayParts(new Date(utcMs));
  const timeParts = timeFormatter.formatToParts(new Date(utcMs));
  const hour = Number(timeParts.find((part) => part.type === "hour")?.value ?? "0") % 24;
  const minute = Number(timeParts.find((part) => part.type === "minute")?.value ?? "0");
  const truncatedUtc = Math.floor(utcMs / 60_000) * 60_000;
  return Date.UTC(year, month - 1, day, hour, minute) - truncatedUtc;
}

/** Converts a Casablanca wall-clock date + HH:MM into a UTC ISO timestamp. */
function zonedTimeToUtcIso(year: number, month: number, day: number, hhmm: string): string {
  const [hour, minute] = hhmm.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const firstPass = guess - tzOffsetMs(guess);
  const secondPass = guess - tzOffsetMs(firstPass); // refine across DST edges
  return new Date(secondPass).toISOString();
}

/** Deterministic break id: md5("label:YYYY-MM-DD") formatted as a UUID. */
export function breakId(label: string, dayKey: string): string {
  const hex = createHash("md5").update(`${label}:${dayKey}`).digest("hex");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

const pad = (value: number) => String(value).padStart(2, "0");

/** `YYYY-MM-DD` for the Africa/Casablanca day containing `now`. */
export function casablancaDayKey(now = new Date()): string {
  const { year, month, day } = zonedDayParts(now);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** UTC ISO instant of 00:00 Africa/Casablanca on the day containing `now`. */
export function startOfCasablancaDay(now = new Date()): string {
  const { year, month, day } = zonedDayParts(now);
  return zonedTimeToUtcIso(year, month, day, "00:00");
}

/**
 * Lists every concrete break for the next 14 days from every active schedule
 * row in an active class group. Mirrors the old `upcoming_breaks` view.
 */
export function listUpcomingBreaks(now = new Date()): BreakRow[] {
  const schedules = getDb()
    .prepare(
      `SELECT s.group_id, s.weekday, s.starts_at, s.ends_at, s.label
       FROM schedules s
       JOIN class_groups g ON g.id = s.group_id
       WHERE s.active = 1 AND g.active = 1
       ORDER BY s.starts_at, s.label`,
    )
    .all() as unknown as ScheduleRow[];
  if (!schedules.length) return [];

  const byWeekday = new Map<number, ScheduleRow[]>();
  for (const schedule of schedules) {
    const bucket = byWeekday.get(schedule.weekday) ?? [];
    bucket.push(schedule);
    byWeekday.set(schedule.weekday, bucket);
  }

  const breaks: BreakRow[] = [];
  const { year, month, day } = zonedDayParts(now);
  for (let offset = 0; offset < DAYS_AHEAD; offset++) {
    const calendarDay = new Date(Date.UTC(year, month - 1, day + offset));
    const yearUtc = calendarDay.getUTCFullYear();
    const monthUtc = calendarDay.getUTCMonth() + 1;
    const dayUtc = calendarDay.getUTCDate();
    const dayKey = `${yearUtc}-${pad(monthUtc)}-${pad(dayUtc)}`;
    // ISO weekday: Monday = 1 … Sunday = 7
    const weekday = ((calendarDay.getUTCDay() + 6) % 7) + 1;
    for (const schedule of byWeekday.get(weekday) ?? []) {
      breaks.push({
        id: breakId(schedule.label, dayKey),
        group_id: schedule.group_id,
        starts_at: zonedTimeToUtcIso(yearUtc, monthUtc, dayUtc, schedule.starts_at),
        ends_at: zonedTimeToUtcIso(yearUtc, monthUtc, dayUtc, schedule.ends_at),
        label: schedule.label,
        active: true,
      });
    }
  }
  return breaks;
}
