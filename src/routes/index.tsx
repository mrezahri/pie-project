// BreakBite storefront route — the shell around the screen.
//
// All state and data access live in useStorefront(); each screen and dialog is
// its own component under src/features/storefront/. This file only wires the
// chrome (header, navigation, footer and dialogs) to the controller.

import { createFileRoute } from "@tanstack/react-router";
import {
  CircleUserRound,
  Coffee,
  Globe2,
  LogOut,
  Menu as MenuIcon,
  Moon,
  PackageCheck,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Language } from "@/lib/breakbite-i18n";
import { useStorefront } from "@/features/storefront/use-storefront";
import { AdminView } from "@/features/storefront/views/admin-view";
import { HomeView } from "@/features/storefront/views/home-view";
import { MenuView } from "@/features/storefront/views/menu-view";
import { OrdersView } from "@/features/storefront/views/orders-view";
import { ShopView } from "@/features/storefront/views/shop-view";
import { StandView } from "@/features/storefront/views/stand-view";
import { CartDrawer } from "@/features/storefront/dialogs/cart-drawer";
import { AuthModal } from "@/features/storefront/dialogs/auth-modal";
import { AdminUnlockDialog } from "@/features/storefront/dialogs/admin-unlock";
import { QrScannerDialog } from "@/features/storefront/dialogs/qr-scanner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BreakBite | Campus food, ready for your break" },
      {
        name: "description",
        content: "Pre-order campus snacks from partner shops and pick them up when the bell rings.",
      },
      { property: "og:title", content: "BreakBite | Campus food, ready for your break" },
      {
        property: "og:description",
        content: "Pre-order campus snacks from partner shops and pick them up when the bell rings.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#17ad79" },
    ],
    links: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/breakbite-192.png" },
    ],
  }),
  component: BreakBite,
});

export function BreakBite() {
  const ctx = useStorefront();
  const {
    language,
    setLanguage,
    view,
    setView,
    cart,
    setCartOpen,
    light,
    setLight,
    t,
    isArabic,
    ordersQuery,
    account,
    isAdmin,
    isStudent,
    isShop,
    isStand,
    shops,
    admin,
    itemCount,
    profile,
    showAuth,
    logout,
  } = ctx;

  const page =
    view === "menu" ? (
      <MenuView {...ctx} />
    ) : view === "orders" ? (
      <OrdersView {...ctx} />
    ) : view === "shop" ? (
      <ShopView {...ctx} />
    ) : view === "stand" ? (
      <StandView {...ctx} />
    ) : view === "admin" ? (
      <AdminView {...ctx} />
    ) : (
      <HomeView {...ctx} />
    );

  const ordersForNav = isStudent ? (ordersQuery.data?.length ?? 0) : 0;
  const nav = [
    { id: "home", label: t.home, icon: Sparkles },
    { id: "menu", label: t.menu, icon: Coffee },
    { id: "orders", label: t.orders, icon: PackageCheck },
    // Secret entrance: type "shop" anywhere to open this space.
    ...(isShop || isAdmin ? [{ id: "shop", label: t.shop, icon: Store }] : []),
    ...(isStand || isAdmin ? [{ id: "stand", label: t.stand, icon: QrCode }] : []),
    ...(isAdmin ? [{ id: "admin", label: t.admin, icon: ShieldCheck }] : []),
  ];

  const navigateTo = (id: string) => {
    setView(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <main className={`bb-app ${light ? "bb-light" : "bb-dark"}`} dir={isArabic ? "rtl" : "ltr"}>
      <div className="bb-utility">
        <span>
          <span className="bb-live-dot" /> {t.active} <i /> ISTA HAY HASSANI 1
        </span>
        <span>
          OFPPT · CASABLANCA <i /> <Globe2 />
          <select
            aria-label={t.language}
            value={language}
            onChange={(event) => setLanguage(event.target.value as Language)}
          >
            <option value="fr">FR</option>
            <option value="en">EN</option>
            <option value="ar">عربي</option>
          </select>
        </span>
      </div>
      <header className="bb-header">
        <Button variant="brandMark" onClick={() => navigateTo("home")}>
          <span className="bb-brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span className="bb-wordmark">
            break<span>bite</span>
          </span>
        </Button>
        <div className="bb-school-mark">
          <span>ISTA</span>
          <div>
            Hay Hassani 1<small>OFPPT · Casablanca</small>
          </div>
        </div>
        <nav className="bb-nav">
          {nav.map(({ id, label, icon: Icon }) => (
            <Button
              key={id}
              variant={view === id ? "navActive" : "nav"}
              onClick={() => navigateTo(id)}
            >
              <Icon />
              {label}
              {id === "orders" && ordersForNav ? <i /> : null}
            </Button>
          ))}
        </nav>
        <div className="bb-header-actions">
          <Button
            variant="icon"
            size="icon"
            aria-label={light ? "Dark mode" : "Light mode"}
            onClick={() => setLight((value) => !value)}
          >
            {light ? <Moon /> : <Sun />}
          </Button>
          {account?.profile ? (
            <Button variant="profile" onClick={logout}>
              <span className="bb-avatar">
                {(profile?.display_name ?? account.userId).slice(0, 1).toUpperCase()}
              </span>
              <span>{profile?.display_name?.split(" ")[0] ?? t.signedAs}</span>
              <LogOut />
            </Button>
          ) : (
            <Button variant="outline" onClick={() => showAuth()}>
              <CircleUserRound />
              {t.signIn}
            </Button>
          )}
          <Button
            variant="cartIcon"
            size="icon"
            aria-label={t.cart}
            onClick={() => setCartOpen(true)}
          >
            <ShoppingBag />
            {itemCount ? <i>{itemCount}</i> : null}
          </Button>
          <Button
            className="bb-mobile-nav-trigger"
            variant="icon"
            size="icon"
            aria-label="Open menu"
            onClick={() => setView(view === "menu" ? "home" : "menu")}
          >
            <MenuIcon />
          </Button>
        </div>
      </header>
      <nav className="bb-mobile-nav" aria-label="Main navigation">
        {[
          { id: "home", label: t.home, icon: Sparkles },
          { id: "menu", label: t.menu, icon: Coffee },
          { id: "orders", label: t.orders, icon: PackageCheck },
          { id: "cart", label: t.cart, icon: ShoppingBag },
        ].map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant={view === id ? "navActive" : "nav"}
            onClick={() => (id === "cart" ? setCartOpen(true) : navigateTo(id))}
            aria-label={label}
          >
            <Icon />
            <span>{label}</span>
            {id === "cart" && itemCount ? <i>{itemCount}</i> : null}
          </Button>
        ))}
      </nav>
      <div className="bb-main">{page}</div>
      <footer className="bb-footer">
        <Button variant="brandMark" onClick={() => navigateTo("home")}>
          <span className="bb-brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span className="bb-wordmark">
            break<span>bite</span>
          </span>
        </Button>
        <span>ISTA Hay Hassani 1 · OFPPT Casablanca</span>
        <span>Cash at pickup</span>
      </footer>

      <CartDrawer {...ctx} />

      <AuthModal {...ctx} />
      <AdminUnlockDialog {...ctx} />
      <QrScannerDialog {...ctx} />
    </main>
  );
}
