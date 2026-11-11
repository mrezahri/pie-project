// Pure formatting and parsing helpers for the BreakBite storefront.

export const isOfpptEmail = (value: string) => /^[^\s@]+@ofppt-edu\.ma$/i.test(value.trim());

export function parseStudentCsv(text: string) {
  const rows = text
    .split(/\r?\n/)
    .filter((row) => row.trim())
    .map(
      (row) =>
        row.match(/(?:^|,)\s*(?:"((?:[^"]|"")*)"|([^,]*))\s*(?=,|$)/g)?.map((part) =>
          part
            .replace(/^,?\s*"?/, "")
            .replace(/"?\s*$/, "")
            .replace(/""/g, '"'),
        ) ?? [],
    );
  if (!rows.length) return [];
  const header = (rows[0] ?? []).map((entry) => entry.toLowerCase().replace(/[^a-z]/g, ""));
  const isIdColumn = (entry: string) =>
    entry.includes("studentid") ||
    entry.includes("nationalid") ||
    entry.includes("cin") ||
    entry === "id" ||
    entry === "nid";
  const hasHeader = header.some((entry) => entry.includes("studentid") || entry === "name");
  const nameIndex = hasHeader
    ? Math.max(
        0,
        header.findIndex((entry) => entry.includes("name")),
      )
    : 0;
  const classIndex = hasHeader
    ? Math.max(
        1,
        header.findIndex((entry) => entry.includes("class")),
      )
    : 1;
  const idIndex = hasHeader
    ? Math.max(
        2,
        header.findIndex((entry) => isIdColumn(entry)),
      )
    : 2;
  return (hasHeader ? rows.slice(1) : rows)
    .map((row) => ({
      displayName: row[nameIndex]?.trim() ?? "",
      classTag: row[classIndex]?.trim() ?? "",
      studentId: row[idIndex]?.trim() ?? "",
    }))
    .filter((row) => row.studentId && row.classTag);
}
export function formatStatus(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
export function formatOrderTime(value: string) {
  return new Date(value).toLocaleString("fr-MA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  });
}
export function weekdayName(day: number) {
  return new Intl.DateTimeFormat("fr-MA", {
    weekday: "short",
    timeZone: "Africa/Casablanca",
  }).format(new Date(Date.UTC(2024, 0, day)));
}
