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

// Stand view — extracted from the storefront route. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function StandView(ctx: StorefrontContext) {
  const {
    pickupCode,
    setPickupCode,
    setScannerOpen,
    t,
    isAdmin,
    isStand,
    pickupRows,
    pickupMutation,
    markArrivedMutation,
    showAuth,
  } = ctx;
  return (
    <section className="bb-section bb-workspace">
      <div className="bb-page-heading">
        <div>
          <p className="bb-eyebrow">ISTA STAND · PICKUP DESK</p>
          <h1>{t.awaiting}</h1>
        </div>
        <Badge variant="status">
          <span className="stock-dot" />
          {pickupRows.length} active
        </Badge>
      </div>
      {!isStand && !isAdmin ? (
        <EmptyAccess text="Pickup staff accounts only." onSignIn={() => showAuth()} />
      ) : (
        <div className="bb-pickup-columns">
          {["dispatched", "at_stand"].map((status) => (
            <section className="bb-pickup-lane" key={status}>
              <h2>
                <span className={status === "at_stand" ? "stock-dot stock-ready" : "stock-dot"} />
                {status === "at_stand" ? t.atStand : t.dispatched}
                <Badge variant="count">
                  {pickupRows.filter((order) => order.status === status).length}
                </Badge>
              </h2>
              {pickupRows
                .filter((order) => order.status === status)
                .map((order) => (
                  <article className="bb-pickup-order" key={order.order_id}>
                    <strong className="bb-code-display">{order.pickup_code}</strong>
                    <span>
                      {order.student_name} · {order.class_tag}
                    </span>
                    <small>{order.break_label ?? "Break"}</small>
                    <div className="bb-pickup-items">
                      {order.items.map((item, index) => (
                        <span key={`${order.order_id}-${index}`}>
                          {item.name} × {item.quantity} <small>{item.shop}</small>
                        </span>
                      ))}
                    </div>
                    {status === "dispatched" ? (
                      <Button
                        variant="brand"
                        size="sm"
                        onClick={() => markArrivedMutation.mutate(order.pickup_code)}
                      >
                        {t.atStand}
                        <Check />
                      </Button>
                    ) : (
                      <Button
                        variant="brand"
                        size="sm"
                        onClick={() => {
                          setPickupCode(order.pickup_code);
                          pickupMutation.mutate(order.pickup_code);
                        }}
                      >
                        {t.verify}
                        <QrCode />
                      </Button>
                    )}
                  </article>
                ))}
            </section>
          ))}
        </div>
      )}
      {isStand || isAdmin ? (
        <div className="bb-manual-pickup">
          <div>
            <QrCode />
            <div>
              <strong>{t.code}</strong>
              <small>One code, all bags.</small>
            </div>
          </div>
          <div>
            <Input
              aria-label={t.code}
              inputMode="numeric"
              maxLength={6}
              placeholder="000000"
              value={pickupCode}
              onChange={(event) => setPickupCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            <Button variant="outline" onClick={() => setScannerOpen(true)}>
              <QrCode />
              {t.scanQr}
            </Button>
            <Button
              variant="brand"
              disabled={pickupCode.length !== 6 || pickupMutation.isPending}
              onClick={() => pickupMutation.mutate(pickupCode)}
            >
              {t.verify}
              <ArrowRight />
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
