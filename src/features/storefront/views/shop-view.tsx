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
import { toast } from "sonner";

import type { ShopQueueRow } from "../types";
import type { StorefrontContext } from "../use-storefront";

// Shop view — extracted from the storefront route. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function ShopView(ctx: StorefrontContext) {
  const {
    shopGateId,
    setShopGateId,
    shopGateCode,
    setShopGateCode,
    password,
    pickupCode,
    priceDrafts,
    setPriceDrafts,
    stockDrafts,
    setStockDrafts,
    t,
    shopQuery,
    account,
    isAdmin,
    isShop,
    shops,
    inventory,
    selectedBreak,
    mergedMenu,
    profile,
    unlockShopMutation,
    updateShopMutation,
    menuSaveMutation,
    stockSaveMutation,
    selectedName,
    showAuth,
  } = ctx;
  return (
    <section className="bb-section bb-workspace">
      <div className="bb-page-heading">
        <div>
          <p className="bb-eyebrow">ISTA HAY HASSANI 1 · PARTNER</p>
          <h1>{t.shop}</h1>
        </div>
        <Badge variant="safe">
          <Store />
          {shopQuery.data?.selectedShop?.name ?? "Shop desk"}
        </Badge>
      </div>
      {!isShop && !isAdmin ? (
        <form
          className="bb-student-claim"
          onSubmit={(event) => {
            event.preventDefault();
            if (!account?.profile) {
              toast.info("Sign in first, then enter the shop password.");
              showAuth();
              return;
            }
            unlockShopMutation.mutate({ data: { shopId: shopGateId, code: shopGateCode } });
          }}
        >
          <p className="bb-eyebrow">{t.shopGateTitle}</p>
          <p>{t.shopGateNote}</p>
          <label>
            {t.chooseShop}
            <select
              required
              value={shopGateId}
              onChange={(event) => setShopGateId(event.target.value)}
            >
              <option value="">—</option>
              {shops.map((shop) => (
                <option value={shop.id} key={shop.id}>
                  {shop.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t.shopPassword}
            <Input
              required
              type="password"
              autoComplete="off"
              value={shopGateCode}
              onChange={(event) => setShopGateCode(event.target.value)}
            />
          </label>
          <Button variant="brand" type="submit" disabled={unlockShopMutation.isPending}>
            {t.enterShop}
            <ArrowRight />
          </Button>
        </form>
      ) : (
        <>
          <div className="bb-ops-stats">
            <div>
              <span>
                <PackageCheck />
              </span>
              <strong>{shopQuery.data?.orders.length ?? 0}</strong>
              <small>{t.incoming}</small>
            </div>
            <div>
              <span>
                <Timer />
              </span>
              <strong>{shopQuery.data?.selectedShop?.cutoff_minutes ?? 15} min</strong>
              <small>{t.cutoff}</small>
            </div>
            <div>
              <span>
                <ShieldCheck />
              </span>
              <strong>
                {shopQuery.data?.orders.filter((order) =>
                  ["accepted", "preparing"].includes(order.suborder_status),
                ).length ?? 0}
              </strong>
              <small>Accepted / preparing</small>
            </div>
          </div>
          <div className="bb-ops-heading">
            <h2>{t.incoming}</h2>
            <span className="bb-live-label">
              <i /> Live queue
            </span>
          </div>
          <div className="bb-shop-orders">
            {(shopQuery.data?.orders ?? []).map((order: ShopQueueRow) => (
              <article className="bb-shop-order" key={order.suborder_id}>
                <div className="bb-shop-order-head">
                  <div>
                    <Badge variant="status">{formatStatus(order.suborder_status)}</Badge>
                    <strong>{order.student_name}</strong>
                    <small>
                      {order.class_tag || "Student"} · {order.break_label ?? "Upcoming break"}
                    </small>
                  </div>
                  <div className="bb-pickup-mini">
                    <small>{t.pickupCode}</small>
                    <b>{order.pickup_code}</b>
                  </div>
                </div>
                <div className="bb-shop-lines">
                  {order.items.map((item, i) => (
                    <div key={`${order.suborder_id}-${i}`}>
                      <span>
                        {item.name} × {item.quantity}
                        {item.hot ? ` · ${t.hot}` : ""}
                      </span>
                      <b>{Number(item.unitPrice) * item.quantity} MAD</b>
                    </div>
                  ))}
                </div>
                <div className="bb-shop-actions">
                  {order.suborder_status === "placed" ? (
                    <Button
                      variant="brand"
                      size="sm"
                      onClick={() =>
                        updateShopMutation.mutate({
                          data: { suborderId: order.suborder_id, status: "accepted" },
                        })
                      }
                    >
                      {t.confirm}
                      <ArrowRight />
                    </Button>
                  ) : null}
                  {order.suborder_status === "accepted" ? (
                    <Button
                      variant="brand"
                      size="sm"
                      onClick={() =>
                        updateShopMutation.mutate({
                          data: { suborderId: order.suborder_id, status: "preparing" },
                        })
                      }
                    >
                      {t.preparing}
                      <ArrowRight />
                    </Button>
                  ) : null}
                  {order.suborder_status === "preparing" ? (
                    <Button
                      variant="brand"
                      size="sm"
                      onClick={() =>
                        updateShopMutation.mutate({
                          data: { suborderId: order.suborder_id, status: "ready" },
                        })
                      }
                    >
                      {t.markReady}
                      <Check />
                    </Button>
                  ) : null}
                  {order.suborder_status === "ready" ? (
                    <Button
                      variant="brand"
                      size="sm"
                      onClick={() =>
                        updateShopMutation.mutate({
                          data: { suborderId: order.suborder_id, status: "dispatched" },
                        })
                      }
                    >
                      {t.dispatched}
                      <Truck />
                    </Button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
          <div className="bb-ops-heading">
            <h2>
              {t.schedule} · {t.stock}
            </h2>
          </div>
          <div className="bb-inventory-list">
            {mergedMenu
              .filter((item) => item.shopId === shopQuery.data?.selectedShop?.id)
              .map((item) => (
                <div className="bb-inventory-row" key={item.id}>
                  <span>{item.emoji}</span>
                  <strong>{selectedName(item)}</strong>
                  <label>
                    {t.price}
                    <div>
                      <Input
                        type="number"
                        min="0"
                        max="20"
                        aria-label={`${t.price} ${item.name}`}
                        value={priceDrafts[item.id] ?? item.price}
                        onChange={(event) =>
                          setPriceDrafts((draft) => ({ ...draft, [item.id]: event.target.value }))
                        }
                      />
                      <small>MAD</small>
                    </div>
                  </label>
                  <label>
                    Stock
                    <div>
                      <Input
                        type="number"
                        min="0"
                        max="500"
                        aria-label={`Stock ${item.name}`}
                        value={stockDrafts[item.id] ?? item.stock}
                        onChange={(event) =>
                          setStockDrafts((draft) => ({ ...draft, [item.id]: event.target.value }))
                        }
                      />
                      <small>units</small>
                    </div>
                  </label>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Save ${item.name}`}
                    onClick={() => {
                      const price = Number(priceDrafts[item.id] ?? item.price);
                      const stock = Number(stockDrafts[item.id] ?? item.stock);
                      menuSaveMutation.mutate({ data: { itemId: item.id, price } });
                      if (selectedBreak)
                        stockSaveMutation.mutate({
                          data: { itemId: item.id, breakId: selectedBreak.id, stock },
                        });
                    }}
                  >
                    {menuSaveMutation.isPending || stockSaveMutation.isPending ? (
                      <span className="bb-spinner" />
                    ) : (
                      <Check />
                    )}
                  </Button>
                </div>
              ))}
          </div>
        </>
      )}
    </section>
  );
}
