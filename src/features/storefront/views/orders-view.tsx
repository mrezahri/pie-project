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

// Orders view — extracted from the storefront route. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function OrdersView(ctx: StorefrontContext) {
  const {
    pickupCode,
    t,
    ordersQuery,
    isStudent,
    mergedMenu,
    cancelMutation,
    selectedName,
    showAuth,
    scrollMenu,
  } = ctx;
  return (
    <section className="bb-section bb-workspace">
      <div className="bb-page-heading">
        <div>
          <p className="bb-eyebrow">{t.pickupCode}</p>
          <h1>{t.orders}</h1>
        </div>
        <Button variant="brand" onClick={scrollMenu}>
          {t.viewMenu}
          <ArrowRight />
        </Button>
      </div>
      {!isStudent ? (
        <EmptyAccess text={t.signInRequired} onSignIn={() => showAuth()} />
      ) : (ordersQuery.data ?? []).length === 0 ? (
        <div className="bb-empty bb-empty-wide">
          <PackageCheck />
          <strong>{t.emptyCartHint}</strong>
          <Button variant="brand" onClick={scrollMenu}>
            {t.viewMenu}
          </Button>
        </div>
      ) : (
        <div className="bb-order-list">
          {ordersQuery.data?.map((order) => (
            <article className="bb-order-card" key={order.id}>
              <div className="bb-order-top">
                <div>
                  <Badge variant={order.status === "picked_up" ? "safe" : "status"}>
                    {formatStatus(order.status)}
                  </Badge>
                  <h2>{order.break?.label ?? "Break"}</h2>
                  <p>{formatOrderTime(order.created_at)}</p>
                </div>
                {order.status === "placed" ? (
                  <Button
                    variant="outline"
                    onClick={() => cancelMutation.mutate({ data: { orderId: order.id } })}
                  >
                    {t.remove}
                  </Button>
                ) : null}
              </div>
              <div className="bb-order-ticket">
                <div>
                  <QRCodeSVG value={order.pickup_code} size={92} />
                  <small>{t.pickupCode}</small>
                </div>
                <strong>{order.pickup_code}</strong>
              </div>
              <div className="bb-order-items">
                {order.items.map((line) => (
                  <div key={`${order.id}-${line.item_id}`}>
                    <span>
                      {mergedMenu.find((item) => item.id === line.item_id)?.emoji}{" "}
                      {selectedName(
                        mergedMenu.find((item) => item.id === line.item_id) ??
                          bundledMenu.find((item) => item.id === line.item_id),
                      )}{" "}
                      × {line.quantity}
                      {line.hot ? ` · ${t.hot}` : ""}
                    </span>
                    <b>{Number(line.unit_price) * line.quantity} MAD</b>
                  </div>
                ))}
              </div>
              <Separator />
              <div className="bb-order-total">
                <span>{t.total}</span>
                <strong>{Number(order.total).toFixed(2)} MAD</strong>
              </div>
              <p className="bb-cash-note">
                <Wallet />
                {t.cashNote}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
