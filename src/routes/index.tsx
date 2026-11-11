// BreakBite storefront route — the shell around the screen.
//
// All state and data access live in useStorefront(); each screen is its own
// component under src/features/storefront/views/. This file only wires the
// chrome (header, navigation, footer and dialogs) to the controller.

import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  CircleUserRound,
  Coffee,
  Globe2,
  LogOut,
  Menu as MenuIcon,
  Minus,
  Moon,
  PackageCheck,
  Plus,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Sun,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import lunchPhoto from "@/assets/breakbite-lunch.jpg";
import type { Language } from "@/lib/breakbite-i18n";
import { useStorefront } from "@/features/storefront/use-storefront";
import { AdminView } from "@/features/storefront/views/admin-view";
import { HomeView } from "@/features/storefront/views/home-view";
import { MenuView } from "@/features/storefront/views/menu-view";
import { OrdersView } from "@/features/storefront/views/orders-view";
import { ShopView } from "@/features/storefront/views/shop-view";
import { StandView } from "@/features/storefront/views/stand-view";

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
    cartOpen,
    setCartOpen,
    authOpen,
    setAuthOpen,
    authMode,
    setAuthMode,
    authView,
    adminUnlockOpen,
    setAdminUnlockOpen,
    adminCodeInput,
    setAdminCodeInput,
    email,
    setEmail,
    password,
    setPassword,
    fullName,
    setFullName,
    classTag,
    setClassTag,
    studentId,
    setStudentId,
    phone,
    setPhone,
    scannerOpen,
    setScannerOpen,
    videoRef,
    light,
    setLight,
    setChosenBreakId,
    t,
    isArabic,
    ordersQuery,
    account,
    isAdmin,
    isStudent,
    isShop,
    isStand,
    admin,
    selectedBreaks,
    selectedBreak,
    itemCount,
    cartTotal,
    profile,
    placeMutation,
    claimMutation,
    unlockAdminMutation,
    setQuantity,
    selectedName,
    showAuth,
    handleAccountForm,
    logout,
    checkout,
    submitClaim,
    scrollMenu,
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

      {cartOpen ? (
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
      ) : null}

      {authOpen ? (
        <div className="bb-modal-backdrop" role="presentation" onClick={() => setAuthOpen(false)}>
          <section
            className="bb-auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bb-auth-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="bb-auth-art">
              <Button
                variant="icon"
                size="icon"
                aria-label={t.close}
                onClick={() => setAuthOpen(false)}
              >
                <X />
              </Button>
              <img src={lunchPhoto} alt="Moroccan campus lunch" width={1600} height={1008} />
              <p className="bb-eyebrow">ISTA HAY HASSANI 1</p>
              <strong>{t.loginTitle}</strong>
            </div>
            <div className="bb-auth-form-wrap">
              {authView === "claim" && account?.profile ? (
                <>
                  <div className="bb-auth-title">
                    <p className="bb-eyebrow">BREAKBITE ACCOUNT</p>
                    <h2 id="bb-auth-title">{t.linkStudent}</h2>
                    <p>{t.noAccount}</p>
                  </div>
                  <form className="bb-student-claim" onSubmit={submitClaim}>
                    <label>
                      {t.studentId}
                      <Input
                        required
                        value={studentId}
                        onChange={(event) => setStudentId(event.target.value)}
                      />
                    </label>
                    <label>
                      {t.fullName}
                      <Input
                        required
                        value={fullName}
                        onChange={(event) => setFullName(event.target.value)}
                      />
                    </label>
                    <label>
                      {t.classTag}
                      <Input
                        required
                        value={classTag}
                        onChange={(event) => setClassTag(event.target.value)}
                      />
                    </label>
                    <label>
                      {t.phone}
                      <Input value={phone} onChange={(event) => setPhone(event.target.value)} />
                    </label>
                    <Button
                      variant="brand"
                      type="submit"
                      size="lg"
                      disabled={claimMutation.isPending}
                    >
                      {t.linkStudent}
                      <ArrowRight />
                    </Button>
                  </form>
                  <button className="bb-auth-switch" onClick={() => setAuthOpen(false)}>
                    {t.close}
                  </button>
                </>
              ) : (
                <>
                  <div className="bb-auth-title">
                    <p className="bb-eyebrow">BREAKBITE ACCOUNT</p>
                    <h2 id="bb-auth-title">{authMode === "signIn" ? t.signIn : t.createAccount}</h2>
                    <p>{t.loginHint}</p>
                  </div>
                  <form className="bb-auth-form" onSubmit={handleAccountForm}>
                    {authMode === "signUp" ? (
                      <label>
                        {t.fullName}
                        <Input
                          required
                          value={fullName}
                          onChange={(event) => setFullName(event.target.value)}
                          autoComplete="name"
                        />
                      </label>
                    ) : null}
                    <label>
                      {t.email}
                      <Input
                        required
                        type="email"
                        placeholder="name@ofppt-edu.ma"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                      />
                    </label>
                    <label>
                      {t.password}
                      <Input
                        required
                        type="password"
                        minLength={8}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={authMode === "signIn" ? "current-password" : "new-password"}
                      />
                    </label>
                    <Button variant="brand" type="submit" size="lg">
                      {authMode === "signIn" ? t.continue : t.createAccount}
                      <ArrowRight />
                    </Button>
                  </form>
                  <button
                    className="bb-auth-switch"
                    onClick={() => setAuthMode(authMode === "signIn" ? "signUp" : "signIn")}
                  >
                    {authMode === "signIn" ? t.registerMode : t.loginMode}
                  </button>
                  {account?.profile && !profile?.student_id ? (
                    <form className="bb-student-claim" onSubmit={submitClaim}>
                      <Separator />
                      <p>{t.noAccount}</p>
                      <label>
                        {t.studentId}
                        <Input
                          required
                          value={studentId}
                          onChange={(event) => setStudentId(event.target.value)}
                        />
                      </label>
                      <label>
                        {t.fullName}
                        <Input
                          required
                          value={fullName}
                          onChange={(event) => setFullName(event.target.value)}
                        />
                      </label>
                      <label>
                        {t.classTag}
                        <Input
                          required
                          value={classTag}
                          onChange={(event) => setClassTag(event.target.value)}
                        />
                      </label>
                      <label>
                        {t.phone}
                        <Input value={phone} onChange={(event) => setPhone(event.target.value)} />
                      </label>
                      <Button variant="brand" type="submit" disabled={claimMutation.isPending}>
                        {t.linkStudent}
                        <ArrowRight />
                      </Button>
                    </form>
                  ) : (
                    <p className="bb-auth-note">{t.noAccount}</p>
                  )}
                </>
              )}
            </div>
          </section>
        </div>
      ) : null}
      {adminUnlockOpen ? (
        <div
          className="bb-modal-backdrop"
          role="presentation"
          onClick={() => setAdminUnlockOpen(false)}
        >
          <section
            className="bb-scanner-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Admin unlock"
            onClick={(event) => event.stopPropagation()}
            style={{ maxWidth: 380 }}
          >
            <div className="bb-drawer-head">
              <h2>Admin unlock</h2>
              <Button
                variant="icon"
                size="icon"
                aria-label={t.close}
                onClick={() => setAdminUnlockOpen(false)}
              >
                <X />
              </Button>
            </div>
            <form
              className="bb-student-claim"
              onSubmit={(event) => {
                event.preventDefault();
                unlockAdminMutation.mutate({ data: { code: adminCodeInput } });
              }}
            >
              <p className="bb-auth-note">
                Enter the admin code to unlock the admin panel for this account.
              </p>
              <label>
                Admin code
                <Input
                  required
                  autoFocus
                  type="password"
                  placeholder="Admin code"
                  value={adminCodeInput}
                  onChange={(event) => setAdminCodeInput(event.target.value)}
                />
              </label>
              <Button variant="brand" type="submit" disabled={unlockAdminMutation.isPending}>
                Unlock
                <ArrowRight />
              </Button>
            </form>
          </section>
        </div>
      ) : null}
      {scannerOpen ? (
        <div
          className="bb-modal-backdrop"
          role="presentation"
          onClick={() => setScannerOpen(false)}
        >
          <section
            className="bb-scanner-panel"
            role="dialog"
            aria-modal="true"
            aria-label={t.scanQr}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="bb-drawer-head">
              <h2>{t.scanQr}</h2>
              <Button
                variant="icon"
                size="icon"
                aria-label={t.close}
                onClick={() => setScannerOpen(false)}
              >
                <X />
              </Button>
            </div>
            <p>{t.cameraHint}</p>
            <video ref={videoRef} className="bb-scanner-video" playsInline muted />
            <Button variant="outline" onClick={() => setScannerOpen(false)}>
              {t.close}
            </Button>
          </section>
        </div>
      ) : null}
    </main>
  );
}
