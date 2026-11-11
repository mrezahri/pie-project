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
import {
  categories,
  menuItems as bundledMenu,
  shopNames,
  tagLabels,
  type FoodTag,
} from "@/lib/breakbite-menu";
import { isValidCutoffMinutes, isValidMenuPrice } from "@/lib/breakbite-rules";
import type { ShopQueueRow } from "../types";
import type { StorefrontContext } from "../use-storefront";

// Menu view — extracted from the storefront route. The JSX is unchanged;
// every value it reads comes from the shared storefront controller.
export function MenuView(ctx: StorefrontContext) {
  const {
    category,
    setCategory,
    shopFilter,
    setShopFilter,
    tagFilter,
    setTagFilter,
    search,
    setSearch,
    budget,
    setBudget,
    cart,
    setCartOpen,
    t,
    shops,
    filteredItems,
    itemCount,
    productCard,
  } = ctx;
  return (
    <section className="bb-section bb-menu-page">
      <div className="bb-page-heading">
        <div>
          <p className="bb-eyebrow">
            {t.active} · {t.maxPrice}
          </p>
          <h1>{t.browse}</h1>
        </div>
        <Button variant="outline" onClick={() => setCartOpen(true)}>
          <ShoppingBag />
          {t.cart}
          <Badge variant="count">{itemCount}</Badge>
        </Button>
      </div>
      <div className="bb-menu-tools">
        <label className="bb-search">
          <Search />
          <Input
            aria-label={t.search}
            placeholder={t.search}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <span>/</span>
        </label>
        <label className="bb-select">
          <Store />
          <select
            aria-label={t.shops}
            value={shopFilter}
            onChange={(event) => setShopFilter(event.target.value)}
          >
            <option>All shops</option>
            {shopNames.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <label className="bb-select">
          <Filter />
          <select
            aria-label={t.tags}
            value={tagFilter}
            onChange={(event) => setTagFilter(event.target.value as FoodTag | "all")}
          >
            <option value="all">{t.tags}</option>
            {Object.entries(tagLabels).map(([key, value]) => (
              <option value={key} key={key}>
                {value}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
      </div>
      <div className="bb-category-row">
        <div className="bb-categories">
          {categories.map((entry) => (
            <Button
              key={entry}
              variant={category === entry ? "chipActive" : "chip"}
              size="sm"
              onClick={() => setCategory(entry)}
            >
              {entry === "All" ? t.all : entry}
            </Button>
          ))}
        </div>
        <label className="bb-budget">
          <Wallet />
          <span>{t.budget}</span>
          <input
            type="range"
            min="3"
            max="20"
            value={budget}
            onChange={(event) => setBudget(Number(event.target.value))}
          />
          <b>{budget} MAD</b>
        </label>
      </div>
      <div className="bb-results-line">
        <span>{filteredItems.length} items</span>
      </div>
      <div className="bb-product-grid">{filteredItems.map(productCard)}</div>
      {!filteredItems.length ? (
        <div className="bb-empty">
          <Search />
          <strong>No menu items match that search.</strong>
          <Button
            variant="textLink"
            onClick={() => {
              setSearch("");
              setCategory("All");
              setShopFilter("All shops");
              setTagFilter("all");
              setBudget(20);
            }}
          >
            {t.viewAll}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
