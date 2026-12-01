// BreakBite UI copy for the three supported languages.

export type Language = "fr" | "en" | "ar";

export type Copy = {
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
  dashboard: string;
  favorites: string;
  noFavorites: string;
  noFavoritesHint: string;
  details: string;
  addToBag: string;
  ingredientsNote: string;
  history: string;
  timeline: string;
  revenue: string;
  ordersToday: string;
  averageOrder: string;
  lowStock: string;
  activity: string;
  saved: string;
  unsaved: string;
  products: string;
  noOrders: string;
  noOrdersHint: string;
  openMenu: string;
  account: string;
  browseAll: string;
  from: string;
  orderPlaced: string;
  cancelOrder: string;
  languagesSaved: string;
};

export const copy: Record<Language, Copy> = {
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
    dashboard: "My space",
    favorites: "Saved dishes",
    noFavorites: "Nothing saved yet",
    noFavoritesHint: "Tap the heart on a dish to keep it here for later.",
    details: "Dish details",
    addToBag: "Add to bag",
    ingredientsNote: "The shop has not published ingredients or allergens for this dish yet.",
    history: "Order history",
    timeline: "Progress",
    revenue: "Revenue",
    ordersToday: "Orders today",
    averageOrder: "Average order",
    lowStock: "Low stock",
    activity: "Recent activity",
    saved: "Saved",
    unsaved: "Removed from saved",
    products: "Products",
    noOrders: "No orders yet",
    noOrdersHint: "Your first order will appear here as soon as you place it.",
    openMenu: "Open the menu",
    account: "Account",
    browseAll: "Browse all dishes",
    from: "from",
    orderPlaced: "Order placed",
    cancelOrder: "Cancel order",
    languagesSaved: "Language saved",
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
    dashboard: "Mon espace",
    favorites: "Plats enregistrés",
    noFavorites: "Rien d’enregistré",
    noFavoritesHint: "Touche le cœur d’un plat pour le retrouver ici.",
    details: "Détails du plat",
    addToBag: "Ajouter au sac",
    ingredientsNote:
      "La boutique n’a pas encore publié les ingrédients ni les allergènes de ce plat.",
    history: "Historique des commandes",
    timeline: "Progression",
    revenue: "Chiffre d’affaires",
    ordersToday: "Commandes du jour",
    averageOrder: "Panier moyen",
    lowStock: "Stock faible",
    activity: "Activité récente",
    saved: "Enregistré",
    unsaved: "Retiré des favoris",
    products: "Produits",
    noOrders: "Aucune commande",
    noOrdersHint: "Ta première commande apparaîtra ici.",
    openMenu: "Ouvrir le menu",
    account: "Compte",
    browseAll: "Voir tous les plats",
    from: "dès",
    orderPlaced: "Commande passée",
    cancelOrder: "Annuler la commande",
    languagesSaved: "Langue enregistrée",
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
    dashboard: "مساحتي",
    favorites: "الأطباق المحفوظة",
    noFavorites: "لا يوجد شيء محفوظ",
    noFavoritesHint: "اضغط على القلب لحفظ الطبق هنا.",
    details: "تفاصيل الطبق",
    addToBag: "أضف إلى الحقيبة",
    ingredientsNote: "لم ينشر المتجر المكونات أو مسببات الحساسية لهذا الطبق بعد.",
    history: "سجل الطلبات",
    timeline: "التقدم",
    revenue: "الإيرادات",
    ordersToday: "طلبات اليوم",
    averageOrder: "متوسط الطلب",
    lowStock: "مخزون منخفض",
    activity: "النشاط الأخير",
    saved: "تم الحفظ",
    unsaved: "تمت الإزالة من المحفوظات",
    products: "المنتجات",
    noOrders: "لا توجد طلبات",
    noOrdersHint: "سيظهر طلبك الأول هنا.",
    openMenu: "افتح القائمة",
    account: "الحساب",
    browseAll: "تصفح كل الأطباق",
    from: "ابتداءً من",
    orderPlaced: "تم تقديم الطلب",
    cancelOrder: "إلغاء الطلب",
    languagesSaved: "تم حفظ اللغة",
  },
};
