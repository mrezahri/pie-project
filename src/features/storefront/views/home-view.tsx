import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Coffee,
  FileUp,
  Filter,
  Globe2,
  Heart,
  Leaf,
  LogOut,
  Menu as MenuIcon,
  Minus,
  Moon,
  PackageCheck,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  Timer,
  Trash2,
  Truck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

import { EmptyAccess } from "@/components/breakbite/empty-access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import lunchPhoto from "@/assets/breakbite-lunch.jpg";
import { formatOrderTime, formatStatus, weekdayName } from "@/lib/breakbite-format";
import { categories, menuItems as bundledMenu, shopNames, tagLabels } from "@/lib/breakbite-menu";
import { isValidCutoffMinutes, isValidMenuPrice } from "@/lib/breakbite-rules";
import type { ShopQueueRow } from "../types";
import type { StorefrontContext } from "../use-storefront";

// Home view — extracted from the storefront route. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function HomeView(ctx: StorefrontContext) {
  const {
    language,
    setView,
    setChosenBreakId,
    t,
    shops,
    selectedBreaks,
    selectedBreak,
    mergedMenu,
    nearestBreak,
    breakMinutes,
    productCard,
    scrollMenu,
  } = ctx;
  return (
    <>
      <section className="bb-hero-band">
        <div className="bb-hero-copy">
          <p className="bb-eyebrow">
            <span className="bb-live-dot" /> ISTA HAY HASSANI 1 <span className="bb-eyebrow-sep" />{" "}
            OFPPT · CASABLANCA
          </p>
          <h1>{t.noQueue}</h1>
          <p className="bb-hero-subtitle">{t.subtitle}</p>
          <div className="bb-hero-actions">
            <Button variant="brand" size="lg" onClick={scrollMenu}>
              {t.viewMenu}
              <ArrowRight />
            </Button>
            <Button variant="heroLink" onClick={() => setView("orders")}>
              {t.track}
              <ChevronRight />
            </Button>
          </div>
          <div className="bb-hero-trust">
            <span>
              <Wallet /> Cash at pickup
            </span>
          </div>
        </div>
        <div className="bb-hero-visual">
          <img
            src={lunchPhoto}
            alt="Campus lunch with a kefta sandwich, msemen, mint tea and fresh fruit"
            width={1600}
            height={1008}
          />
          <div className="bb-image-note">
            <span>
              <Clock3 />
            </span>
            <div>
              <strong>
                {nearestBreak
                  ? new Date(nearestBreak.starts_at).toLocaleTimeString(
                      language === "fr" ? "fr-MA" : "en-GB",
                      { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Casablanca" },
                    )
                  : "13:00"}
              </strong>
              <small>
                {t.nextBreak} ·{" "}
                {breakMinutes > 60
                  ? `${Math.floor(breakMinutes / 60)}h ${breakMinutes % 60} min`
                  : `${breakMinutes} min`}
              </small>
            </div>
            <span className="bb-note-arrow">
              <ArrowRight />
            </span>
          </div>
        </div>
        <div className="bb-hero-index">
          01 <span /> 03
        </div>
      </section>
      <section className="bb-intro-strip">
        <p>
          <Sparkles /> <span>{t.homeTitle}</span>
        </p>
        <span className="bb-strip-caption">
          {shops.length ? `${shops.length.toString().padStart(2, "0")} ${t.shops}` : "05"} <i />{" "}
          {t.maxPrice}
        </span>
      </section>
      <section className="bb-section bb-featured">
        <div className="bb-section-head">
          <div>
            <p className="bb-eyebrow">
              {t.today} · {t.active}
            </p>
            <h2>{t.popular}</h2>
          </div>
          <Button variant="textLink" onClick={scrollMenu}>
            {t.viewAll}
            <ArrowRight />
          </Button>
        </div>
        <div className="bb-product-grid">
          {["shawarma-01", "msemen-01", "burger-01", "orange-juice-01"].map((id, index) => {
            const item =
              mergedMenu.find((entry) => entry.id === id) ??
              bundledMenu.find((entry) => entry.id === id);
            return item ? productCard(item, index) : null;
          })}
        </div>
      </section>
      <section className="bb-break-banner">
        <div>
          <span className="bb-break-icon">
            <Timer />
          </span>
          <div>
            <p className="bb-eyebrow">{t.selectBreak}</p>
            <strong>{nearestBreak?.label ?? "Lunch break"}</strong>
          </div>
        </div>
        <div className="bb-break-times">
          {selectedBreaks.slice(0, 3).map((br) => (
            <button
              className={br.id === selectedBreak?.id ? "is-selected" : ""}
              key={br.id}
              onClick={() => {
                setChosenBreakId(br.id);
                setView("menu");
              }}
            >
              <b>
                {new Date(br.starts_at).toLocaleTimeString("en-GB", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Africa/Casablanca",
                })}
              </b>
              <small>{br.label}</small>
            </button>
          ))}
        </div>
        <Button variant="brand" onClick={scrollMenu}>
          {t.ready}
          <ArrowRight />
        </Button>
      </section>
    </>
  );
}
