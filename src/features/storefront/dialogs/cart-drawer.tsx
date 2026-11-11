import { ArrowRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { Button } from "@/components/ui/button";

import type { StorefrontContext } from "../use-storefront";

// Cart drawer — extracted from the storefront route shell. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function CartDrawer(ctx: StorefrontContext) {
  const {
    cartOpen,
    cart,
    setCartOpen,
    setChosenBreakId,
    t,
    selectedBreaks,
    selectedBreak,
    cartTotal,
    placeMutation,
    setQuantity,
    selectedName,
    checkout,
    scrollMenu,
  } = ctx;
  return cartOpen ? (
    <div className="bb-drawer-backdrop" role="presentation" onClick={() => setCartOpen(false)}>
      <aside
        className="bb-cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={t.cart}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="bb-drawer-head">
          <div>
            <p className="bb-eyebrow">{t.cash}</p>
            <h2>{t.cart}</h2>
          </div>
          <Button
            variant="icon"
            size="icon"
            aria-label={t.close}
            onClick={() => setCartOpen(false)}
          >
            <X />
          </Button>
        </div>
        {cart.length ? (
          <>
            <label className="bb-break-select">
              {t.selectBreak}
              <select
                value={selectedBreak?.id ?? ""}
                onChange={(event) => setChosenBreakId(event.target.value)}
              >
                {selectedBreaks.map((br) => (
                  <option value={br.id} key={br.id}>
                    {br.label} ·{" "}
                    {new Date(br.starts_at).toLocaleTimeString("en-GB", {
                      hour: "2-digit",
                      minute: "2-digit",
                      timeZone: "Africa/Casablanca",
                    })}
                  </option>
                ))}
              </select>
            </label>
            <div className="bb-cart-lines">
              {cart.map((line) => (
                <div className="bb-cart-line" key={line.item.id}>
                  <span className="bb-cart-emoji">{line.item.emoji}</span>
                  <div>
                    <strong>{selectedName(line.item)}</strong>
                    <small>
                      {line.item.shop} · {line.hot ? `${t.hot} · ` : ""}
                      {line.item.price + (line.hot ? line.item.hotExtra : 0)} MAD
                    </small>
                    <div className="bb-cart-qty">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setQuantity(line.item, line.quantity - 1)}
                        aria-label="Decrease quantity"
                      >
                        <Minus />
                      </Button>
                      <span>{line.quantity}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setQuantity(line.item, line.quantity + 1)}
                        aria-label="Increase quantity"
                      >
                        <Plus />
                      </Button>
                    </div>
                  </div>
                  <Button
                    variant="icon"
                    size="icon"
                    aria-label={`${t.remove} ${selectedName(line.item)}`}
                    onClick={() => setQuantity(line.item, 0)}
                  >
                    <X />
                  </Button>
                </div>
              ))}
            </div>
            <div className="bb-cart-summary">
              <div>
                <span>{t.cash}</span>
                <strong>{t.cashNote}</strong>
              </div>
              <div className="bb-cart-total">
                <span>{t.total}</span>
                <strong>{cartTotal.toFixed(2)} MAD</strong>
              </div>
              <Button
                variant="brand"
                size="lg"
                className="bb-checkout"
                disabled={placeMutation.isPending || !selectedBreak}
                onClick={checkout}
              >
                {placeMutation.isPending ? "Placing…" : t.place}
                <ArrowRight />
              </Button>
              <small>{t.cashNote}</small>
            </div>
          </>
        ) : (
          <div className="bb-cart-empty">
            <ShoppingBag />
            <strong>{t.emptyCart}</strong>
            <span>{t.emptyCartHint}</span>
            <Button
              variant="brand"
              onClick={() => {
                setCartOpen(false);
                scrollMenu();
              }}
            >
              {t.viewMenu}
              <ArrowRight />
            </Button>
          </div>
        )}
      </aside>
    </div>
  ) : null;
}
