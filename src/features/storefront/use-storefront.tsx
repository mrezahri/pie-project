// Storefront controller — all of the state, queries, mutations and derived
// values that the BreakBite screen needs, kept in one hook so the view
// components in ./views stay presentational.
//
// Extracted verbatim from the route component; the behavior is unchanged.

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import * as React from "react";
import { useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Heart, Leaf, Minus, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  approveShop,
  assignStaff,
  cancelMyOrder,
  claimStudent,
  confirmPickup,
  createMenuItem,
  createShop,
  getAdminData,
  resetShopPassword,
  setShopActive,
  setShopPassword,
  getMenu,
  unlockAdmin,
  unlockShop,
  getStudentBreaks,
  getMyAccount,
  getMyOrders,
  getPickupQueue,
  getShopQueue,
  importStudents,
  markOrderAtStand,
  placeOrder as placeOrderServer,
  saveBreakTime,
  saveItemStock,
  saveMenuItem,
  saveSetting,
  setMenuItemActive,
  toggleFavorite,
  toggleStudent,
  saveShopCutoff,
  saveLocale,
  updateMenuItem,
  updateShopOrder,
} from "@/lib/breakbite.functions";
import type { AdminData, PickupQueueData, Role } from "@/lib/breakbite.functions";
import {
  menuItems as bundledMenu,
  tagLabels,
  type FoodCategory,
  type FoodTag,
  type MenuItem,
} from "@/lib/breakbite-menu";
import { isValidMenuPrice } from "@/lib/breakbite-rules";
import { copy, type Language } from "@/lib/breakbite-i18n";
import { isOfpptEmail, parseStudentCsv } from "@/lib/breakbite-format";
import { foodImageAlt, foodImageFor } from "@/lib/breakbite-images";
import { useQrScanner } from "@/hooks/use-qr-scanner";
import type { BreakRow, CartLine, DatabaseMenuItem } from "./types";

const LANGUAGE_KEY = "breakbite.language";
const CART_KEY = "breakbite.cart.v1";

function readStoredLanguage(): Language {
  if (typeof window === "undefined") return "fr";
  const stored = window.localStorage?.getItem(LANGUAGE_KEY) ?? null;
  return stored === "fr" || stored === "en" || stored === "ar" ? stored : "fr";
}

function readStoredCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage?.getItem(CART_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((line): line is CartLine =>
      Boolean(
        line &&
        typeof line === "object" &&
        "item" in line &&
        "quantity" in line &&
        typeof (line as CartLine).quantity === "number" &&
        (line as CartLine).item?.id,
      ),
    );
  } catch {
    return [];
  }
}

export function useStorefront() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [language, setLanguage] = useState<Language>(readStoredLanguage);
  const [view, setView] = useState("home");
  const [category, setCategory] = useState<"All" | FoodCategory>("All");
  const [shopFilter, setShopFilter] = useState("All shops");
  const [tagFilter, setTagFilter] = useState<FoodTag | "all">("all");
  const [search, setSearch] = useState("");
  const [budget, setBudget] = useState(20);
  const [cart, setCart] = useState<CartLine[]>(readStoredCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signIn" | "signUp">("signIn");
  const [authView, setAuthView] = useState<"auth" | "claim">("auth");
  const [adminUnlockOpen, setAdminUnlockOpen] = useState(false);
  const [adminCodeInput, setAdminCodeInput] = useState("");
  const [shopGateId, setShopGateId] = useState("");
  const [shopGateCode, setShopGateCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [classTag, setClassTag] = useState("");
  const [studentId, setStudentId] = useState("");
  const [phone, setPhone] = useState("");
  const [pickupCode, setPickupCode] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [light, setLight] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [chosenBreakId, setChosenBreakId] = useState("");
  const [staffRole, setStaffRole] = useState<Role>("stand");
  const [staffUserId, setStaffUserId] = useState("");
  const [staffShopId, setStaffShopId] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [cutoffDrafts, setCutoffDrafts] = useState<Record<string, string>>({});
  const [newShopName, setNewShopName] = useState("");
  const [shopPasswordDrafts, setShopPasswordDrafts] = useState<Record<string, string>>({});
  const [productDraft, setProductDraft] = useState({
    name: "",
    nameFr: "",
    nameAr: "",
    category: "Morning" as FoodCategory,
    price: "",
    emoji: "🍽️",
    shopId: "",
  });
  const t = copy[language];
  const isArabic = language === "ar";
  const isStorefrontView = view === "home" || view === "menu";
  const isOrdersView = view === "orders";
  const isShopView = view === "shop";
  const isStandView = view === "stand";
  const isAdminView = view === "admin";

  const menuQuery = useQuery({
    queryKey: ["breakbite-menu"],
    queryFn: () => getMenu(),
    staleTime: 30_000,
  });
  const accountQuery = useQuery({
    queryKey: ["breakbite-account"],
    queryFn: () => getMyAccount(),
    retry: false,
  });
  const studentBreaksQuery = useQuery({
    queryKey: ["breakbite-student-breaks"],
    queryFn: () => getStudentBreaks(),
    enabled: (accountQuery.data?.roles ?? []).includes("student") && isStorefrontView,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const ordersQuery = useQuery({
    queryKey: ["breakbite-orders"],
    queryFn: () => getMyOrders(),
    enabled: (accountQuery.data?.roles ?? []).includes("student") && isOrdersView,
    refetchInterval: isOrdersView ? 10_000 : false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const pickupQuery = useQuery({
    queryKey: ["breakbite-pickup"],
    queryFn: () => getPickupQueue(),
    enabled:
      (accountQuery.data?.roles ?? []).some((role: Role) => role === "stand" || role === "admin") &&
      isStandView,
    refetchInterval: isStandView ? 7_000 : false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const shopQuery = useQuery({
    queryKey: ["breakbite-shop"],
    queryFn: () => getShopQueue({ data: {} }),
    enabled:
      (accountQuery.data?.roles ?? []).some((role: Role) => role === "shop" || role === "admin") &&
      isShopView,
    refetchInterval: isShopView ? 10_000 : false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const adminQuery = useQuery({
    queryKey: ["breakbite-admin"],
    queryFn: () => getAdminData(),
    enabled: (accountQuery.data?.roles ?? []).includes("admin") && isAdminView,
    refetchInterval: isAdminView ? 30_000 : false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const account = accountQuery.data;
  const roles = (account?.roles ?? []) as Role[];
  const isAdmin = roles.includes("admin");
  const isStudent = roles.includes("student");
  const isShop = roles.includes("shop");
  const isStand = roles.includes("stand");

  useEffect(() => {
    if (!isStorefrontView) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isStorefrontView]);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isArabic ? "rtl" : "ltr";
    try {
      window.localStorage?.setItem(LANGUAGE_KEY, language);
    } catch {
      // Storage can be blocked in private mode; the choice still applies in-session.
    }
  }, [language, isArabic]);
  useEffect(() => {
    try {
      window.localStorage?.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage failures: the cart still works for this session.
    }
  }, [cart]);
  const refreshAfterAuthChange = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["breakbite-account"] });
    void queryClient.invalidateQueries({ queryKey: ["breakbite-orders"] });
    void queryClient.invalidateQueries({ queryKey: ["breakbite-student-breaks"] });
    void router.invalidate();
  }, [queryClient, router]);
  useEffect(() => {
    if (account?.roles.length) {
      if (account.roles.includes("admin")) setView("admin");
      else if (account.roles.includes("shop")) setView("shop");
      else if (account.roles.includes("stand")) setView("stand");
    }
  }, [account?.roles]);

  // Secret shortcuts, Konami-style — type a word anywhere on the page:
  //   "admin" → admin panel (secret code required)
  //   "shop"  → shop space (shop name + shop password required)
  // The buffer only keeps the last 5 letters typed, so nothing is recorded.
  useEffect(() => {
    const MAGIC = ["admin", "shop"];
    let buffer = "";
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.key.length !== 1 || !/[a-zA-Z]/.test(event.key)) return;
      buffer = (buffer + event.key.toLowerCase()).slice(-5);
      const word = MAGIC.find((candidate) => candidate === buffer);
      if (!word) return;
      buffer = "";
      if (!account?.profile) {
        toast.info(`Sign in first, then type "${word}" again.`);
        return;
      }
      if (word === "admin") {
        if (isAdmin) {
          setView("admin");
          return;
        }
        setAdminCodeInput("");
        setAdminUnlockOpen(true);
        return;
      }
      // "shop": the shop view itself shows the shop list + password gate.
      if (!isShop) {
        setShopGateId("");
        setShopGateCode("");
      }
      setView("shop");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [account?.profile, isAdmin, isShop]);

  const dbItems = useMemo(
    () => (menuQuery.data?.items ?? []) as DatabaseMenuItem[],
    [menuQuery.data?.items],
  );
  const shops = useMemo(() => menuQuery.data?.shops ?? [], [menuQuery.data?.shops]) as Array<{
    id: string;
    name: string;
    cutoff_minutes: number;
  }>;
  const inventory = useMemo(
    () => menuQuery.data?.inventory ?? [],
    [menuQuery.data?.inventory],
  ) as Array<{ item_id: string; break_id: string; stock: number }>;
  const breaks = useMemo(
    () => (menuQuery.data?.breaks ?? []) as BreakRow[],
    [menuQuery.data?.breaks],
  );
  const admin: AdminData | undefined = adminQuery.data;
  const pickupRows: PickupQueueData[] = pickupQuery.data ?? [];
  const selectedBreaks = useMemo(() => {
    const eligibleBreaks = studentBreaksQuery.data ?? breaks;
    const future = eligibleBreaks.filter((br) => Date.parse(br.starts_at) > now + 15 * 60_000);
    return future;
  }, [breaks, studentBreaksQuery.data, now]);
  const selectedBreak = selectedBreaks.find((br) => br.id === chosenBreakId) ?? selectedBreaks[0];
  const mergedMenu = useMemo(() => {
    const bundledById = new Map(bundledMenu.map((item) => [item.id, item]));
    const shopById = new Map(shops.map((shop) => [shop.id, shop]));
    const inventoryByKey = new Map(inventory.map((row) => [`${row.item_id}:${row.break_id}`, row]));
    const visible = dbItems.length
      ? dbItems
      : bundledMenu.map((item) => ({
          ...item,
          shop_id: item.shopId,
          name_fr: item.nameFr,
          name_ar: item.nameAr,
          hot_extra: item.hotExtra,
          active: true,
          halal: true,
        }));
    return visible.map((item) => {
      const seed = bundledById.get(item.id);
      const shop = shopById.get(item.shop_id);
      const stockRow = selectedBreak
        ? inventoryByKey.get(`${item.id}:${selectedBreak.id}`)
        : undefined;
      return {
        id: item.id,
        name: item.name,
        nameFr: item.name_fr,
        nameAr: item.name_ar,
        category: item.category,
        price: Number(item.price),
        emoji: seed?.emoji ?? item.emoji,
        tags: item.tags ?? seed?.tags ?? [],
        shop: shop?.name ?? seed?.shop ?? "Campus shop",
        shopId: item.shop_id,
        heatable: item.heatable,
        hotExtra: Number(item.hot_extra),
        stock: stockRow?.stock ?? 50,
      } as MenuItem;
    });
  }, [dbItems, inventory, selectedBreak, shops]);
  const filteredItems = useMemo(
    () =>
      mergedMenu.filter((item) => {
        const term = search.trim().toLowerCase();
        return (
          (category === "All" || category === item.category) &&
          (shopFilter === "All shops" || shopFilter === item.shop) &&
          (tagFilter === "all" || item.tags.includes(tagFilter)) &&
          item.price <= budget &&
          (!term ||
            [item.name, item.nameFr, item.nameAr, item.shop].some((part) =>
              part.toLowerCase().includes(term),
            ))
        );
      }),
    [mergedMenu, category, shopFilter, tagFilter, budget, search],
  );
  const itemCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const cartTotal = cart.reduce(
    (sum, line) => sum + (line.item.price + (line.hot ? line.item.hotExtra : 0)) * line.quantity,
    0,
  );
  const nearestBreak = selectedBreaks[0];
  const breakMinutes = nearestBreak
    ? Math.max(0, Math.ceil((Date.parse(nearestBreak.starts_at) - now) / 60_000))
    : 0;
  const profile = account?.profile;

  const invalidateOrders = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["breakbite-orders"] }),
      queryClient.invalidateQueries({ queryKey: ["breakbite-shop"] }),
      queryClient.invalidateQueries({ queryKey: ["breakbite-pickup"] }),
      queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] }),
    ]);
  const placeMutation = useMutation({
    mutationFn: placeOrderServer,
    onSuccess: async () => {
      setCart([]);
      setCartOpen(false);
      setView("orders");
      await invalidateOrders();
      toast.success(t.placed);
    },
    onError: (error) => toast.error(error.message),
  });
  const claimMutation = useMutation({
    mutationFn: claimStudent,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-account"] });
      setAuthOpen(false);
      toast.success(t.linkStudent);
    },
    onError: (error) => toast.error(error.message),
  });
  const unlockAdminMutation = useMutation({
    mutationFn: unlockAdmin,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-account"] });
      setAdminUnlockOpen(false);
      setAdminCodeInput("");
      toast.success("Admin unlocked — welcome back.");
    },
    onError: (error) => toast.error(error.message),
  });
  const unlockShopMutation = useMutation({
    mutationFn: unlockShop,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-account"] });
      await queryClient.invalidateQueries({ queryKey: ["breakbite-shop"] });
      setShopGateCode("");
      toast.success(t.shopUnlocked);
    },
    onError: (error) => toast.error(error.message),
  });
  const updateShopMutation = useMutation({
    mutationFn: updateShopOrder,
    onSuccess: invalidateOrders,
    onError: (error) => toast.error(error.message),
  });
  const pickupMutation = useMutation({
    mutationFn: async (code: string) => confirmPickup({ data: { pickupCode: code } }),
    onSuccess: async () => {
      setPickupCode("");
      await invalidateOrders();
      toast.success(t.picked);
    },
    onError: (error) => toast.error(error.message),
  });
  const { mutate: mutatePickup } = pickupMutation;
  const verifyPickupCode = useCallback((code: string) => mutatePickup(code), [mutatePickup]);
  const markArrivedMutation = useMutation({
    mutationFn: async (code: string) => markOrderAtStand({ data: { pickupCode: code } }),
    onSuccess: async () => {
      await invalidateOrders();
      toast.success(t.atStand);
    },
    onError: (error) => toast.error(error.message),
  });
  const cancelMutation = useMutation({
    mutationFn: cancelMyOrder,
    onSuccess: async () => {
      await invalidateOrders();
      toast.success(t.remove);
    },
    onError: (error) => toast.error(error.message),
  });
  const approveMutation = useMutation({
    mutationFn: approveShop,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-admin"] });
      await queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] });
    },
    onError: (error) => toast.error(error.message),
  });
  const importMutation = useMutation({
    mutationFn: importStudents,
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-admin"] });
      toast.success(`${result.imported} student records imported`);
    },
    onError: (error) => toast.error(error.message),
  });
  const toggleMutation = useMutation({
    mutationFn: toggleStudent,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["breakbite-admin"] }),
    onError: (error) => toast.error(error.message),
  });
  const scheduleMutation = useMutation({
    mutationFn: saveBreakTime,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["breakbite-admin"] }),
    onError: (error) => toast.error(error.message),
  });
  const cutoffMutation = useMutation({
    mutationFn: saveShopCutoff,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-admin"] });
      await queryClient.invalidateQueries({ queryKey: ["breakbite-shop"] });
      await queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] });
      toast.success("Order cutoff saved.");
    },
    onError: (error) => toast.error(error.message),
  });
  const staffMutation = useMutation({
    mutationFn: assignStaff,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["breakbite-admin"] }),
    onError: (error) => toast.error(error.message),
  });
  const refreshShops = async () => {
    await queryClient.invalidateQueries({ queryKey: ["breakbite-admin"] });
    await queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] });
    await queryClient.invalidateQueries({ queryKey: ["breakbite-shop"] });
  };
  const createShopMutation = useMutation({
    mutationFn: createShop,
    onSuccess: async () => {
      setNewShopName("");
      await refreshShops();
      toast.success("Shop added.");
    },
    onError: (error) => toast.error(error.message),
  });
  const shopActiveMutation = useMutation({
    mutationFn: setShopActive,
    onSuccess: async () => {
      await refreshShops();
      toast.success("Shop updated.");
    },
    onError: (error) => toast.error(error.message),
  });
  const shopPasswordMutation = useMutation({
    mutationFn: setShopPassword,
    onSuccess: async (_data, variables) => {
      setShopPasswordDrafts((prev) => ({ ...prev, [variables.data.shopId]: "" }));
      toast.success("Shop password saved.");
    },
    onError: (error) => toast.error(error.message),
  });
  const shopPasswordResetMutation = useMutation({
    mutationFn: resetShopPassword,
    onSuccess: () => toast.success("Shop password reset to the default."),
    onError: (error) => toast.error(error.message),
  });
  const menuSaveMutation = useMutation({
    mutationFn: saveMenuItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] }),
    onError: (error) => toast.error(error.message),
  });
  const createMenuMutation = useMutation({
    mutationFn: createMenuItem,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] });
      setProductDraft({
        name: "",
        nameFr: "",
        nameAr: "",
        category: "Morning",
        price: "",
        emoji: "🍽️",
        shopId: "",
      });
      toast.success("Product added to the menu.");
    },
    onError: (error) => toast.error(error.message),
  });
  const archiveMenuMutation = useMutation({
    mutationFn: setMenuItemActive,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] });
      toast.success("Product removed from the menu.");
    },
    onError: (error) => toast.error(error.message),
  });
  const stockSaveMutation = useMutation({
    mutationFn: saveItemStock,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["breakbite-menu"] }),
    onError: (error) => toast.error(error.message),
  });

  useQrScanner({
    enabled: scannerOpen,
    videoRef,
    onCode: (code) => {
      setPickupCode(code);
      setScannerOpen(false);
      verifyPickupCode(code);
    },
    onError: () => {
      toast.error(t.cameraFailed);
      setScannerOpen(false);
    },
    onUnavailable: () => setScannerOpen(false),
  });

  const setQuantity = (item: MenuItem, next: number) =>
    setCart((lines) =>
      next <= 0
        ? lines.filter((line) => line.item.id !== item.id)
        : lines.map((line) =>
            line.item.id === item.id ? { ...line, quantity: Math.min(10, next) } : line,
          ),
    );
  const addItem = (item: MenuItem) => {
    setCart((lines) => {
      const line = lines.find((entry) => entry.item.id === item.id);
      if (line?.quantity === 10) {
        toast.error("Maximum 10 items per order line.");
        return lines;
      }
      return line
        ? lines.map((entry) =>
            entry.item.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry,
          )
        : [...lines, { item, quantity: 1, hot: false }];
    });
  };
  const toggleHot = (item: MenuItem, hot: boolean) => {
    if (hot && !isValidMenuPrice(item.price + item.hotExtra)) {
      toast.error("Heated item total cannot exceed 20 MAD.");
      return;
    }
    setCart((lines) => lines.map((line) => (line.item.id === item.id ? { ...line, hot } : line)));
  };
  const selectedName = (item: MenuItem | undefined) =>
    !item
      ? "Menu item"
      : language === "ar"
        ? item.nameAr
        : language === "fr"
          ? item.nameFr
          : item.name;
  const showAuth = (mode: "signIn" | "signUp" = "signIn") => {
    setAuthMode(mode);
    setAuthView("auth");
    setAuthOpen(true);
  };
  // Opens the dialog straight on the national-ID link form (signed-in users
  // who click Commander before linking their record — never the login form).
  const showClaim = () => {
    setAuthView("claim");
    setAuthOpen(true);
  };
  const handleAccountForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!isOfpptEmail(normalizedEmail)) {
      toast.error("Use your OFPPT email address ending in @ofppt-edu.ma.");
      return;
    }
    try {
      if (authMode === "signIn") {
        const response = await fetch("/api/auth/signin", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: normalizedEmail, password }),
        });
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        if (!response.ok) {
          toast.error(payload.error ?? "Could not sign in.");
          return;
        }
        setAuthOpen(false);
        toast.success(`${t.signedAs} ${email}`);
        refreshAfterAuthChange();
      } else {
        const response = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email: normalizedEmail, password, fullName }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          needsVerification?: boolean;
          verificationUrl?: string;
        };
        if (!response.ok) {
          toast.error(payload.error ?? "Could not create your account.");
          return;
        }
        if (payload.needsVerification) {
          setAuthMode("signIn");
          toast.success(
            payload.verificationUrl
              ? "Verify your email with the link on the server console, then sign in."
              : "Check your email to verify your account, then return here to link your national ID.",
          );
          return;
        }
        setAuthOpen(false);
        toast.success("Account created. Link your national ID to start ordering.");
        refreshAfterAuthChange();
      }
    } catch {
      toast.error("The sign-in service is unreachable. Try again.");
    }
  };
  const logout = async () => {
    await fetch("/api/auth/signout", { method: "POST" }).catch(() => {});
    setView("home");
    setCart([]);
    void queryClient.removeQueries({ queryKey: ["breakbite-account"] });
    void queryClient.removeQueries({ queryKey: ["breakbite-orders"] });
    void queryClient.removeQueries({ queryKey: ["breakbite-student-breaks"] });
    void router.invalidate();
    toast.success(t.signOut);
  };
  const checkout = () => {
    if (!account?.profile) {
      showAuth();
      return;
    }
    if (!profile?.student_id) {
      // Signed in, but the account is not linked to an allowlisted national
      // ID yet — send them to the link form, not the login form.
      toast.info(t.noAccount);
      showClaim();
      return;
    }
    if (!isStudent) {
      toast.error("Only student accounts can place orders.");
      return;
    }
    if (!selectedBreak) {
      toast.error("No upcoming break is available.");
      return;
    }
    if (!cart.length) return;
    placeMutation.mutate({
      data: {
        breakId: selectedBreak.id,
        idempotencyKey: crypto.randomUUID(),
        items: cart.map((line) => ({
          itemId: line.item.id,
          quantity: line.quantity,
          hot: line.hot,
        })),
      },
    });
  };
  const submitClaim = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    claimMutation.mutate({ data: { studentId, name: fullName, classTag, phone } });
  };
  const importCsvFile = async () => {
    if (!csvFile) return;
    const text = await csvFile.text();
    const parsed = parseStudentCsv(text);
    if (!parsed.length) {
      toast.error("CSV must include name, class tag, and national ID.");
      return;
    }
    importMutation.mutate({ data: { rows: parsed } });
  };
  const addLineButton = (item: MenuItem) => {
    const line = cart.find((entry) => entry.item.id === item.id);
    return line ? (
      <div className="bb-qty-control">
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Remove one ${selectedName(item)}`}
          onClick={() => setQuantity(item, line.quantity - 1)}
        >
          <Minus />
        </Button>
        <span>{line.quantity}</span>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Add one ${selectedName(item)}`}
          onClick={() => setQuantity(item, line.quantity + 1)}
        >
          <Plus />
        </Button>
      </div>
    ) : (
      <Button variant="brand" size="sm" onClick={() => addItem(item)} disabled={item.stock <= 0}>
        <Plus />
        {item.stock <= 0 ? t.soldOut : t.add}
      </Button>
    );
  };
  const productCard = (item: MenuItem, index: number) => {
    const line = cart.find((entry) => entry.item.id === item.id);
    const categoryClass = `food-accent-${index % 5}`;
    return (
      <article className="bb-product" key={item.id}>
        <div className={`bb-product-art ${categoryClass}`}>
          <img
            className="bb-product-photo"
            src={foodImageFor(item.category, item.id, item.imageUrl)}
            alt={foodImageAlt(item.category, selectedName(item))}
            loading="lazy"
            decoding="async"
          />
          <Button variant="icon" size="icon" aria-label={`Save ${selectedName(item)}`}>
            <Heart />
          </Button>
        </div>
        <div className="bb-product-body">
          <div className="bb-product-kicker">
            <span>{item.shop}</span>
            <span className={item.stock < 10 ? "stock-alert" : ""}>
              <span className="stock-dot" />
              {item.stock} {t.left}
            </span>
          </div>
          <h3>{selectedName(item)}</h3>
          <div className="bb-tags">
            {item.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="soft">
                {tag === "vegetarian" ? <Leaf /> : null}
                {tagLabels[tag]}
              </Badge>
            ))}
          </div>
          <div className="bb-product-bottom">
            <strong>
              {item.price}
              <small> MAD</small>
            </strong>
            {addLineButton(item)}
          </div>
          {line && item.heatable ? (
            <label className="bb-hot-option">
              <input
                type="checkbox"
                checked={line.hot}
                onChange={(event) => toggleHot(item, event.target.checked)}
              />
              <span>
                {t.hot} +{item.hotExtra} MAD
              </span>
            </label>
          ) : null}
        </div>
      </article>
    );
  };
  const scrollMenu = () => {
    setView("menu");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const csvInput = (event: React.ChangeEvent<HTMLInputElement>) =>
    setCsvFile(event.target.files?.[0] ?? null);
  return {
    language,
    setLanguage,
    view,
    setView,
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
    setCart,
    cartOpen,
    setCartOpen,
    authOpen,
    setAuthOpen,
    authMode,
    setAuthMode,
    authView,
    setAuthView,
    adminUnlockOpen,
    setAdminUnlockOpen,
    adminCodeInput,
    setAdminCodeInput,
    shopGateId,
    setShopGateId,
    shopGateCode,
    setShopGateCode,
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
    pickupCode,
    setPickupCode,
    scannerOpen,
    setScannerOpen,
    videoRef,
    csvFile,
    setCsvFile,
    light,
    setLight,
    now,
    setNow,
    chosenBreakId,
    setChosenBreakId,
    staffRole,
    setStaffRole,
    staffUserId,
    setStaffUserId,
    staffShopId,
    setStaffShopId,
    priceDrafts,
    setPriceDrafts,
    stockDrafts,
    setStockDrafts,
    cutoffDrafts,
    setCutoffDrafts,
    newShopName,
    setNewShopName,
    shopPasswordDrafts,
    setShopPasswordDrafts,
    productDraft,
    setProductDraft,
    t,
    isArabic,
    isStorefrontView,
    isOrdersView,
    isShopView,
    isStandView,
    isAdminView,
    menuQuery,
    accountQuery,
    studentBreaksQuery,
    ordersQuery,
    pickupQuery,
    shopQuery,
    adminQuery,
    account,
    roles,
    isAdmin,
    isStudent,
    isShop,
    isStand,
    refreshAfterAuthChange,
    dbItems,
    shops,
    inventory,
    breaks,
    admin,
    pickupRows,
    selectedBreaks,
    selectedBreak,
    mergedMenu,
    filteredItems,
    itemCount,
    cartTotal,
    nearestBreak,
    breakMinutes,
    profile,
    invalidateOrders,
    placeMutation,
    claimMutation,
    unlockAdminMutation,
    unlockShopMutation,
    updateShopMutation,
    pickupMutation,
    verifyPickupCode,
    markArrivedMutation,
    cancelMutation,
    approveMutation,
    importMutation,
    toggleMutation,
    scheduleMutation,
    cutoffMutation,
    staffMutation,
    refreshShops,
    createShopMutation,
    shopActiveMutation,
    shopPasswordMutation,
    shopPasswordResetMutation,
    menuSaveMutation,
    createMenuMutation,
    archiveMenuMutation,
    stockSaveMutation,
    setQuantity,
    addItem,
    toggleHot,
    selectedName,
    showAuth,
    showClaim,
    handleAccountForm,
    logout,
    checkout,
    submitClaim,
    importCsvFile,
    addLineButton,
    productCard,
    scrollMenu,
    csvInput,
  };
}

export type StorefrontContext = ReturnType<typeof useStorefront>;
