import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import * as React from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { QRCodeSVG } from "qrcode.react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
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
  setMenuItemActive,
  toggleStudent,
  saveShopCutoff,
  updateShopOrder,
} from "@/lib/breakbite.functions";
import type { AdminData, PickupQueueData, Role } from "@/lib/breakbite.functions";
import {
  categories,
  menuItems as bundledMenu,
  shopNames,
  tagLabels,
  type FoodCategory,
  type FoodTag,
  type MenuItem,
} from "@/lib/breakbite-menu";
import { isValidCutoffMinutes, isValidMenuPrice } from "@/lib/breakbite-rules";
import lunchPhoto from "@/assets/breakbite-lunch.jpg";

type Language = "fr" | "en" | "ar";
const isOfpptEmail = (value: string) => /^[^\s@]+@ofppt-edu\.ma$/i.test(value.trim());
type CartLine = { item: MenuItem; quantity: number; hot: boolean };
type DatabaseMenuItem = {
  id: string;
  name: string;
  name_fr: string;
  name_ar: string;
  category: FoodCategory;
  price: number;
  emoji: string;
  tags: FoodTag[];
  shop_id: string;
  hot_extra: number;
  heatable: boolean;
  active: boolean;
  halal: boolean;
};
type BreakRow = {
  id: string;
  group_id: string;
  starts_at: string;
  ends_at: string;
  label: string;
  active: boolean;
};
type Copy = {
  home: string;
  menu: string;
  orders: string;
  shop: string;
  stand: string;
  admin: string;
  signIn: string;
  nextBreak: string;
  cutoff: string;
  browse: string;
  viewMenu: string;
  popular: string;
  all: string;
  search: string;
  filters: string;
  cart: string;
  place: string;
  cash: string;
  left: string;
  add: string;
  noQueue: string;
  subtitle: string;
  schedule: string;
  incoming: string;
  confirm: string;
  preparing: string;
  dispatched: string;
  atStand: string;
  picked: string;
  markReady: string;
  scan: string;
  scanQr: string;
  cameraHint: string;
  cameraFailed: string;
  code: string;
  stock: string;
  verify: string;
  awaiting: string;
  shops: string;
  studentsAdmin: string;
  importCsv: string;
  save: string;
  active: string;
  hot: string;
  price: string;
  qty: string;
  budget: string;
  category: string;
  viewAll: string;
  cashNote: string;
  ready: string;
  selectBreak: string;
  close: string;
  loginTitle: string;
  loginHint: string;
  email: string;
  password: string;
  continue: string;
  noAccount: string;
  signedAs: string;
  signOut: string;
  tags: string;
  group: string;
  pickupCode: string;
  language: string;
  settings: string;
  placed: string;
  emptyCart: string;
  emptyCartHint: string;
  total: string;
  remove: string;
  activeOrder: string;
  track: string;
  today: string;
  soldOut: string;
  maxPrice: string;
  signInRequired: string;
  homeTitle: string;
  studentId: string;
  classTag: string;
  fullName: string;
  phone: string;
  linkStudent: string;
  createAccount: string;
  loginMode: string;
  registerMode: string;
  shopGateTitle: string;
  shopGateNote: string;
  chooseShop: string;
  shopPassword: string;
  enterShop: string;
  shopUnlocked: string;
};
const copy: Record<Language, Copy> = {
  en: {
    home: "Home",
    menu: "Menu",
    orders: "My orders",
    shop: "Shop desk",
    stand: "Pickup stand",
    admin: "Admin",
    signIn: "Sign in",
    nextBreak: "NEXT BREAK",
    cutoff: "Order cutoff",
    browse: "Browse the menu",
    viewMenu: "Explore menu",
    popular: "Popular right now",
    all: "All items",
    search: "Search msemen, sandwich…",
    filters: "Filters",
    cart: "Your bag",
    place: "Place order",
    cash: "Cash at pickup",
    left: "left",
    add: "Add",
    noQueue: "Your break, without the queue.",
    subtitle: "Good food. Ready when the bell rings.",
    schedule: "Break schedule",
    incoming: "Incoming orders",
    confirm: "Confirm order",
    preparing: "Preparing",
    dispatched: "Dispatched",
    atStand: "At the stand",
    picked: "Picked up",
    markReady: "Mark ready",
    scanQr: "Scan QR",
    cameraHint: "Center the pickup code in the camera frame.",
    cameraFailed: "The camera could not be opened. Enter the six-digit code instead.",
    scan: "Scan QR or enter code",
    code: "6-digit pickup code",
    stock: "Inventory",
    verify: "Verify pickup",
    awaiting: "Waiting for pickup",
    shops: "Partner shops",
    studentsAdmin: "Student list",
    importCsv: "Import CSV",
    save: "Save changes",
    active: "ACTIVE BREAK",
    hot: "Serve hot",
    price: "Price",
    qty: "Qty",
    budget: "Budget",
    category: "Category",
    viewAll: "View all",
    cashNote: "Pay in cash when you collect your order.",
    ready: "Ready for your break?",
    selectBreak: "Pickup break",
    close: "Close",
    loginTitle: "Your campus, your break.",
    loginHint: "Use your @ofppt-edu.ma email and password.",
    email: "Email address",
    password: "Password",
    continue: "Continue",
    noAccount: "Your national ID must be imported by the admin before you can join.",
    signedAs: "Signed in as",
    signOut: "Sign out",
    tags: "Diet & tags",
    group: "Your group",
    pickupCode: "Pickup code",
    language: "Language",
    settings: "Preferences",
    placed: "Placed",
    emptyCart: "Your bag is empty",
    emptyCartHint: "Pick a snack before the bell.",
    total: "Total",
    remove: "Remove",
    activeOrder: "Active order",
    track: "Track your order",
    today: "Today",
    soldOut: "Sold out",
    maxPrice: "Up to 20 MAD",
    signInRequired: "Sign in to place an order",
    homeTitle: "Make every minute count.",
    studentId: "National ID (CIN)",
    classTag: "Class tag",
    fullName: "Full name",
    phone: "Phone (optional)",
    linkStudent: "Link national ID",
    createAccount: "Create account",
    loginMode: "Already have an account? Sign in",
    registerMode: "New to BreakBite? Create an account",
    shopGateTitle: "Shop access",
    shopGateNote: "Choose your shop and enter its password to open the shop panel.",
    chooseShop: "Choose your shop",
    shopPassword: "Shop password",
    enterShop: "Enter shop panel",
    shopUnlocked: "Shop unlocked",
  },
  fr: {
    home: "Accueil",
    menu: "Menu",
    orders: "Mes commandes",
    shop: "Espace boutique",
    stand: "Point retrait",
    admin: "Admin",
    signIn: "Connexion",
    nextBreak: "PROCHAINE PAUSE",
    cutoff: "Fin des commandes",
    browse: "Voir le menu",
    viewMenu: "Découvrir le menu",
    popular: "Populaires maintenant",
    all: "Tout le menu",
    search: "Chercher msemen, sandwich…",
    filters: "Filtres",
    cart: "Mon sac",
    place: "Commander",
    cash: "Espèces au retrait",
    left: "restants",
    add: "Ajouter",
    noQueue: "Ta pause, sans la queue.",
    subtitle: "Du bon, prêt à la sonnerie.",
    schedule: "Horaires des pauses",
    incoming: "Commandes entrantes",
    confirm: "Confirmer",
    preparing: "En préparation",
    dispatched: "Expédiée",
    atStand: "Au stand",
    picked: "Retirée",
    markReady: "Marquer prêt",
    scanQr: "Scanner le QR",
    cameraHint: "Centre le code de retrait dans le cadre caméra.",
    cameraFailed: "Caméra inaccessible. Saisis plutôt le code à six chiffres.",
    scan: "Scanner ou saisir le code",
    code: "Code de retrait à 6 chiffres",
    stock: "Stock",
    verify: "Valider le retrait",
    awaiting: "En attente de retrait",
    shops: "Boutiques partenaires",
    studentsAdmin: "Liste étudiants",
    importCsv: "Importer CSV",
    save: "Enregistrer",
    active: "PAUSE ACTIVE",
    hot: "Servir chaud",
    price: "Prix",
    qty: "Qté",
    budget: "Budget",
    category: "Catégorie",
    viewAll: "Tout voir",
    cashNote: "Paie en espèces en récupérant ta commande.",
    ready: "Prêt pour ta pause ?",
    selectBreak: "Pause de retrait",
    close: "Fermer",
    loginTitle: "Ton campus, ta pause.",
    loginHint: "Utilise ton e-mail @ofppt-edu.ma et ton mot de passe.",
    email: "Adresse e-mail",
    password: "Mot de passe",
    continue: "Continuer",
    noAccount: "L’admin doit importer ta carte nationale d’identité (CIN) avant ton inscription.",
    signedAs: "Connecté en tant que",
    signOut: "Déconnexion",
    tags: "Régime & tags",
    group: "Ton groupe",
    pickupCode: "Code de retrait",
    language: "Langue",
    settings: "Préférences",
    placed: "Commandée",
    emptyCart: "Ton sac est vide",
    emptyCartHint: "Choisis un snack avant la sonnerie.",
    total: "Total",
    remove: "Retirer",
    activeOrder: "Commande active",
    track: "Suivre la commande",
    today: "Aujourd'hui",
    soldOut: "Épuisé",
    maxPrice: "Jusqu'à 20 MAD",
    signInRequired: "Connecte-toi pour commander",
    homeTitle: "Chaque minute compte.",
    studentId: "Carte nationale (CIN)",
    classTag: "Classe",
    fullName: "Nom complet",
    phone: "Téléphone (facultatif)",
    linkStudent: "Lier ma carte nationale",
    createAccount: "Créer un compte",
    loginMode: "Déjà un compte ? Connexion",
    registerMode: "Nouveau sur BreakBite ? Créer un compte",
    shopGateTitle: "Accès boutique",
    shopGateNote:
      "Choisissez votre boutique et saisissez son mot de passe pour ouvrir l'espace boutique.",
    chooseShop: "Choisissez votre boutique",
    shopPassword: "Mot de passe boutique",
    enterShop: "Entrer dans l'espace boutique",
    shopUnlocked: "Boutique déverrouillée",
  },
  ar: {
    home: "الرئيسية",
    menu: "القائمة",
    orders: "طلباتي",
    shop: "لوحة المتجر",
    stand: "نقطة الاستلام",
    admin: "الإدارة",
    signIn: "تسجيل الدخول",
    nextBreak: "الاستراحة القادمة",
    cutoff: "إغلاق الطلب",
    browse: "تصفح القائمة",
    viewMenu: "اكتشف القائمة",
    popular: "الأكثر طلباً الآن",
    all: "كل الأصناف",
    search: "ابحث عن مسمن أو شطيرة…",
    filters: "تصفية",
    cart: "حقيبتي",
    place: "تأكيد الطلب",
    cash: "الدفع نقداً عند الاستلام",
    left: "متبقية",
    add: "أضف",
    noQueue: "استراحتك، بلا طابور.",
    subtitle: "طعام لذيذ جاهز عند الجرس.",
    schedule: "جدول الاستراحات",
    incoming: "الطلبات الواردة",
    confirm: "تأكيد الطلب",
    preparing: "قيد التحضير",
    dispatched: "تم الإرسال",
    atStand: "في نقطة الاستلام",
    picked: "تم الاستلام",
    markReady: "تأكيد الجاهزية",
    scanQr: "مسح QR",
    cameraHint: "ضع رمز الاستلام داخل إطار الكاميرا.",
    cameraFailed: "تعذر فتح الكاميرا. أدخل الرمز المكون من ستة أرقام.",
    scan: "امسح الرمز أو أدخله",
    code: "رمز استلام من 6 أرقام",
    stock: "المخزون",
    verify: "تأكيد الاستلام",
    awaiting: "بانتظار الاستلام",
    shops: "المتاجر الشريكة",
    studentsAdmin: "قائمة الطلاب",
    importCsv: "استيراد CSV",
    save: "حفظ التغييرات",
    active: "استراحة نشطة",
    hot: "يقدم ساخناً",
    price: "السعر",
    qty: "العدد",
    budget: "الميزانية",
    category: "الفئة",
    viewAll: "عرض الكل",
    cashNote: "الدفع نقداً عند استلام الطلب.",
    ready: "مستعد للاستراحة؟",
    selectBreak: "استراحة الاستلام",
    close: "إغلاق",
    loginTitle: "حرمك، استراحتك.",
    loginHint: "استخدم بريدك @ofppt-edu.ma وكلمة المرور.",
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    continue: "متابعة",
    noAccount: "يجب أن تضيف الإدارة رقم بطاقتك الوطنية قبل التسجيل.",
    signedAs: "تم الدخول باسم",
    signOut: "تسجيل الخروج",
    tags: "النظام الغذائي",
    group: "فصلك",
    pickupCode: "رمز الاستلام",
    language: "اللغة",
    settings: "الإعدادات",
    placed: "تم الطلب",
    emptyCart: "حقيبتك فارغة",
    emptyCartHint: "اختر وجبة قبل الجرس.",
    total: "الإجمالي",
    remove: "حذف",
    activeOrder: "طلب نشط",
    track: "تتبع طلبك",
    today: "اليوم",
    soldOut: "نفد",
    maxPrice: "حتى 20 درهم",
    signInRequired: "سجل الدخول لتأكيد الاستلام",
    homeTitle: "كل دقيقة مهمة.",
    studentId: "رقم البطاقة الوطنية",
    classTag: "الفصل",
    fullName: "الاسم الكامل",
    phone: "الهاتف (اختياري)",
    linkStudent: "ربط رقم البطاقة الوطنية",
    createAccount: "إنشاء حساب",
    loginMode: "لديك حساب؟ تسجيل الدخول",
    registerMode: "جديد في BreakBite؟ إنشاء حساب",
    shopGateTitle: "دخول المتجر",
    shopGateNote: "اختر متجرك وأدخل كلمة المرور لفتح لوحة المتجر.",
    chooseShop: "اختر متجرك",
    shopPassword: "كلمة مرور المتجر",
    enterShop: "دخول لوحة المتجر",
    shopUnlocked: "تم فتح المتجر",
  },
};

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

function BreakBite() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [language, setLanguage] = useState<Language>("fr");
  const [view, setView] = useState("home");
  const [category, setCategory] = useState<"All" | FoodCategory>("All");
  const [shopFilter, setShopFilter] = useState("All shops");
  const [tagFilter, setTagFilter] = useState<FoodTag | "all">("all");
  const [search, setSearch] = useState("");
  const [budget, setBudget] = useState(20);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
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
  }, [language, isArabic]);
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

  useEffect(() => {
    if (!scannerOpen) return;
    let active = true;
    let stopScanner: (() => void) | undefined;
    const video = videoRef.current;
    if (!video) {
      setScannerOpen(false);
      return;
    }
    void (async () => {
      try {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        if (!active) return;
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromConstraints(
          { audio: false, video: { facingMode: { ideal: "environment" } } },
          video,
          (result) => {
            const code = result?.getText().trim();
            if (!active || !code || !/^\d{6}$/.test(code)) return;
            setPickupCode(code);
            setScannerOpen(false);
            verifyPickupCode(code);
          },
        );
        if (!active) controls.stop();
        else stopScanner = () => controls.stop();
      } catch {
        if (active) {
          toast.error(t.cameraFailed);
          setScannerOpen(false);
        }
      }
    })();
    return () => {
      active = false;
      stopScanner?.();
      video.pause();
      if (video.srcObject instanceof MediaStream) {
        video.srcObject.getTracks().forEach((track) => track.stop());
      }
      video.srcObject = null;
    };
  }, [scannerOpen, verifyPickupCode, t.cameraFailed]);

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
          <span className="bb-emoji">{item.emoji}</span>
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

  const homeView = (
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

  const menuView = (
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

  const ordersView = (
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

  const shopView = (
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

  const pickupView = (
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

  const adminView = (
    <section className="bb-section bb-workspace">
      <div className="bb-page-heading">
        <div>
          <p className="bb-eyebrow">ISTA HAY HASSANI 1 · ADMINISTRATION</p>
          <h1>Operations overview</h1>
        </div>
        <Badge variant="status">
          <ShieldCheck />
          {admin?.shops.length ?? shops.length} partner shops
        </Badge>
      </div>
      {!isAdmin ? (
        <EmptyAccess text="Admin accounts only." onSignIn={() => showAuth()} />
      ) : (
        <>
          <div className="bb-ops-stats">
            <div>
              <span>
                <Store />
              </span>
              <strong>{admin?.shops.length ?? 0}</strong>
              <small>{t.shops}</small>
            </div>
            <div>
              <span>
                <UserRound />
              </span>
              <strong>{admin?.students.length ?? 0}</strong>
              <small>Imported students</small>
            </div>
            <div>
              <span>
                <Clock3 />
              </span>
              <strong>15 min</strong>
              <small>{t.cutoff}</small>
            </div>
          </div>
          <section className="bb-admin-panel bb-student-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">CATALOG MANAGEMENT</p>
                <h2>Products</h2>
              </div>
            </div>
            <form
              className="bb-student-claim"
              onSubmit={(event) => {
                event.preventDefault();
                createMenuMutation.mutate({
                  data: { ...productDraft, price: Number(productDraft.price) },
                });
              }}
            >
              <label>
                Product name (English)
                <Input
                  required
                  maxLength={80}
                  value={productDraft.name}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, name: event.target.value }))
                  }
                />
              </label>
              <label>
                Product name (French)
                <Input
                  required
                  maxLength={80}
                  value={productDraft.nameFr}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, nameFr: event.target.value }))
                  }
                />
              </label>
              <label>
                Product name (Arabic)
                <Input
                  required
                  maxLength={80}
                  dir="rtl"
                  value={productDraft.nameAr}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, nameAr: event.target.value }))
                  }
                />
              </label>
              <label>
                Partner shop
                <select
                  required
                  className="bb-product-select"
                  value={productDraft.shopId}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, shopId: event.target.value }))
                  }
                >
                  <option value="">Choose a shop</option>
                  {(admin?.shops ?? []).map((shop) => (
                    <option value={shop.id} key={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Category
                <select
                  className="bb-product-select"
                  value={productDraft.category}
                  onChange={(event) =>
                    setProductDraft((draft) => ({
                      ...draft,
                      category: event.target.value as FoodCategory,
                    }))
                  }
                >
                  {categories
                    .filter((value) => value !== "All")
                    .map((value) => (
                      <option value={value} key={value}>
                        {value}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Price (MAD)
                <Input
                  required
                  type="number"
                  min="0"
                  max="20"
                  step="0.01"
                  value={productDraft.price}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, price: event.target.value }))
                  }
                />
              </label>
              <label>
                Food emoji
                <Input
                  required
                  maxLength={8}
                  value={productDraft.emoji}
                  onChange={(event) =>
                    setProductDraft((draft) => ({ ...draft, emoji: event.target.value }))
                  }
                />
              </label>
              <Button
                type="submit"
                variant="brand"
                disabled={createMenuMutation.isPending || !admin?.shops.length}
              >
                <Plus />
                Add product
              </Button>
            </form>
            <div className="bb-inventory-list">
              {dbItems.map((item) => (
                <div className="bb-inventory-row bb-admin-product-row" key={item.id}>
                  <span>{item.emoji}</span>
                  <strong>{selectedName(mergedMenu.find((entry) => entry.id === item.id))}</strong>
                  <small>
                    {shops.find((shop) => shop.id === item.shop_id)?.name ?? item.shop_id}
                  </small>
                  <span>{Number(item.price)} MAD</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={archiveMenuMutation.isPending}
                    aria-label={`Remove ${item.name} from menu`}
                    onClick={() =>
                      archiveMenuMutation.mutate({ data: { itemId: item.id, active: false } })
                    }
                  >
                    <Trash2 />
                    Remove
                  </Button>
                </div>
              ))}
              {!dbItems.length ? <p>No active products are available yet.</p> : null}
            </div>
          </section>
          <div className="bb-admin-grid">
            <section className="bb-admin-panel">
              <div className="bb-ops-heading">
                <div>
                  <p className="bb-eyebrow">PARTNER + CONTRACT APPROVAL</p>
                  <h2>{t.shops}</h2>
                </div>
              </div>
              {admin?.shops.map((shop) => (
                <div className="bb-admin-shop" key={shop.id}>
                  <span className="bb-shop-icon">
                    <Store />
                  </span>
                  <div>
                    <strong>{shop.name}</strong>
                    <small>
                      {shop.active ? "Active partner" : "Paused"} · cutoff {shop.cutoff_minutes} min
                    </small>
                    <label className="bb-admin-cutoff">
                      Order cutoff (min)
                      <Input
                        type="number"
                        min="10"
                        max="30"
                        aria-label={`Order cutoff ${shop.name} minutes`}
                        value={cutoffDrafts[shop.id] ?? String(shop.cutoff_minutes)}
                        onChange={(event) =>
                          setCutoffDrafts((draft) => ({ ...draft, [shop.id]: event.target.value }))
                        }
                        onBlur={(event) => {
                          const cutoffMinutes = Number(event.currentTarget.value);
                          if (
                            isValidCutoffMinutes(cutoffMinutes) &&
                            cutoffMinutes !== shop.cutoff_minutes
                          )
                            cutoffMutation.mutate({ data: { shopId: shop.id, cutoffMinutes } });
                          else if (!isValidCutoffMinutes(cutoffMinutes)) {
                            setCutoffDrafts((draft) => ({
                              ...draft,
                              [shop.id]: String(shop.cutoff_minutes),
                            }));
                            toast.error("Order cutoff must be between 10 and 30 minutes.");
                          }
                        }}
                      />
                    </label>
                  </div>
                  <Button
                    variant={shop.contract_approved ? "outline" : "brand"}
                    size="sm"
                    onClick={() =>
                      approveMutation.mutate({
                        data: {
                          shopId: shop.id,
                          approved: !shop.contract_approved,
                        },
                      })
                    }
                  >
                    {shop.contract_approved ? "Revoke" : "Approve"}
                  </Button>
                </div>
              ))}
            </section>
            <section className="bb-admin-panel">
              <div className="bb-ops-heading">
                <div>
                  <p className="bb-eyebrow">MONDAY TO FRIDAY · CASABLANCA</p>
                  <h2>{t.schedule}</h2>
                </div>
              </div>
              {admin?.schedules.map((schedule) => (
                <div className="bb-schedule-row" key={schedule.id}>
                  <strong>{schedule.label}</strong>
                  <span>{weekdayName(schedule.weekday)}</span>
                  <Input
                    type="time"
                    aria-label={`${schedule.label} ${weekdayName(schedule.weekday)} start`}
                    defaultValue={schedule.starts_at.slice(0, 5)}
                    onBlur={(event) => {
                      if (
                        event.target.value &&
                        event.target.value !== schedule.starts_at.slice(0, 5)
                      )
                        scheduleMutation.mutate({
                          data: {
                            scheduleId: schedule.id,
                            startsAt: event.target.value,
                            endsAt: schedule.ends_at,
                          },
                        });
                    }}
                  />
                  <span>—</span>
                  <Input
                    type="time"
                    aria-label={`${schedule.label} ${weekdayName(schedule.weekday)} end`}
                    defaultValue={schedule.ends_at.slice(0, 5)}
                    onBlur={(event) => {
                      if (event.target.value && event.target.value !== schedule.ends_at.slice(0, 5))
                        scheduleMutation.mutate({
                          data: {
                            scheduleId: schedule.id,
                            startsAt: schedule.starts_at,
                            endsAt: event.target.value,
                          },
                        });
                    }}
                  />
                </div>
              ))}
            </section>
          </div>
          <section className="bb-admin-panel bb-student-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">CSV · NAME, CLASS TAG, NATIONAL ID</p>
                <h2>{t.studentsAdmin}</h2>
              </div>
              <label className="bb-csv-upload">
                <FileUp />
                <span>{csvFile?.name ?? t.importCsv}</span>
                <input type="file" accept=".csv,text/csv" onChange={csvInput} />
              </label>
              <Button
                variant="brand"
                size="sm"
                disabled={!csvFile || importMutation.isPending}
                onClick={importCsvFile}
              >
                {t.importCsv}
                <ArrowRight />
              </Button>
            </div>
            {admin?.students.length ? (
              admin.students.map((student) => (
                <div className="bb-student-row" key={student.student_id}>
                  <span className="bb-student-avatar">
                    {(student.display_name || student.student_id).slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <strong>{student.display_name || student.student_id}</strong>
                    <small>
                      {student.class_tag || "—"} · {student.student_id}
                    </small>
                  </div>
                  <Badge variant={student.enabled ? "safe" : "warning"}>
                    {student.enabled ? "Enabled" : "Blocked"}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      toggleMutation.mutate({
                        data: { studentId: student.student_id, enabled: !student.enabled },
                      })
                    }
                  >
                    {student.enabled ? "Block" : "Unblock"}
                  </Button>
                </div>
              ))
            ) : (
              <p className="bb-empty-inline">National IDs appear here after a CSV import.</p>
            )}
          </section>
          <section className="bb-admin-panel bb-staff-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">VERIFIED ACCOUNT</p>
                <h2>Assign staff access</h2>
              </div>
            </div>
            <div className="bb-staff-controls">
              <Input
                aria-label="Verified account ID"
                placeholder="Account ID"
                value={staffUserId}
                onChange={(event) => setStaffUserId(event.target.value)}
              />
              <select
                aria-label="Staff role"
                value={staffRole}
                onChange={(event) => setStaffRole(event.target.value as Role)}
              >
                <option value="shop">Shop staff</option>
                <option value="stand">Pickup staff</option>
              </select>
              {staffRole === "shop" ? (
                <select
                  aria-label="Shop assignment"
                  value={staffShopId}
                  onChange={(event) => setStaffShopId(event.target.value)}
                >
                  <option value="">Choose a shop</option>
                  {(admin?.shops ?? []).map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <Button
                variant="brand"
                disabled={!staffUserId || (staffRole === "shop" && !staffShopId)}
                onClick={() =>
                  staffMutation.mutate({
                    data: {
                      userId: staffUserId,
                      role: staffRole,
                      ...(staffRole === "shop" ? { shopId: staffShopId } : {}),
                    },
                  })
                }
              >
                Assign role
                <ArrowRight />
              </Button>
            </div>
            {admin?.accounts.map((person) => (
              <div className="bb-student-row" key={person.id}>
                <span className="bb-student-avatar">
                  <CircleUserRound />
                </span>
                <div>
                  <strong>{person.display_name || person.student_id || "Verified account"}</strong>
                  <small>
                    {person.class_tag || "No class"} · {person.id}
                  </small>
                </div>
                <div className="bb-role-badges">
                  {person.roles.map((role) => (
                    <Badge variant="soft" key={role}>
                      {role}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </section>
          <section className="bb-admin-panel">
            <div className="bb-ops-heading">
              <div>
                <p className="bb-eyebrow">PARTNER SHOPS</p>
                <h2>Shops &amp; passwords</h2>
              </div>
              <span className="bb-live-label">
                <i /> Typing “shop” opens the shop desk
              </span>
            </div>
            <div className="bb-staff-controls">
              <Input
                aria-label="New shop name"
                placeholder="New shop name"
                value={newShopName}
                onChange={(event) => setNewShopName(event.target.value)}
              />
              <Button
                variant="brand"
                disabled={newShopName.trim().length < 2 || createShopMutation.isPending}
                onClick={() => createShopMutation.mutate({ data: { name: newShopName.trim() } })}
              >
                Add shop
                <ArrowRight />
              </Button>
            </div>
            {(admin?.shops ?? []).map((shop) => (
              <div className="bb-staff-shop" key={shop.id}>
                <div className="bb-staff-shop-head">
                  <div>
                    <strong>{shop.name}</strong>
                    <small> · {shop.id}</small>
                  </div>
                  <Badge variant={shop.active ? "safe" : "warning"}>
                    {shop.active ? "Active" : "Removed"}
                  </Badge>
                </div>
                <div className="bb-staff-controls">
                  <Input
                    aria-label={`New password for ${shop.name}`}
                    placeholder="New password"
                    type="password"
                    autoComplete="new-password"
                    value={shopPasswordDrafts[shop.id] ?? ""}
                    onChange={(event) =>
                      setShopPasswordDrafts((prev) => ({
                        ...prev,
                        [shop.id]: event.target.value,
                      }))
                    }
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={
                      (shopPasswordDrafts[shop.id] ?? "").trim().length < 4 ||
                      shopPasswordMutation.isPending
                    }
                    onClick={() =>
                      shopPasswordMutation.mutate({
                        data: {
                          shopId: shop.id,
                          password: (shopPasswordDrafts[shop.id] ?? "").trim(),
                        },
                      })
                    }
                  >
                    Save password
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={shopPasswordResetMutation.isPending}
                    onClick={() => shopPasswordResetMutation.mutate({ data: { shopId: shop.id } })}
                  >
                    Reset password
                  </Button>
                  <Button
                    variant={shop.active ? "outline" : "brand"}
                    size="sm"
                    disabled={shopActiveMutation.isPending}
                    onClick={() =>
                      shopActiveMutation.mutate({
                        data: { shopId: shop.id, active: !shop.active },
                      })
                    }
                  >
                    {shop.active ? "Remove shop" : "Restore shop"}
                  </Button>
                </div>
              </div>
            ))}
          </section>
        </>
      )}
    </section>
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
  const page =
    view === "menu"
      ? menuView
      : view === "orders"
        ? ordersView
        : view === "shop"
          ? shopView
          : view === "stand"
            ? pickupView
            : view === "admin"
              ? adminView
              : homeView;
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

type ShopQueueRow = {
  suborder_id: string;
  order_id: string;
  pickup_code: string;
  order_status: string;
  suborder_status: string;
  student_name: string;
  class_tag: string;
  break_label: string | null;
  items: Array<{ name: string; quantity: number; hot: boolean; unitPrice: number }>;
  total: number;
};
function EmptyAccess({ text, onSignIn }: { text: string; onSignIn: () => void }) {
  return (
    <div className="bb-empty bb-empty-wide">
      <ShieldCheck />
      <strong>{text}</strong>
      <Button variant="brand" onClick={onSignIn}>
        Sign in
        <ArrowRight />
      </Button>
    </div>
  );
}
function parseStudentCsv(text: string) {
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
function formatStatus(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function formatOrderTime(value: string) {
  return new Date(value).toLocaleString("fr-MA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Casablanca",
  });
}
function weekdayName(day: number) {
  return new Intl.DateTimeFormat("fr-MA", {
    weekday: "short",
    timeZone: "Africa/Casablanca",
  }).format(new Date(Date.UTC(2024, 0, day)));
}
