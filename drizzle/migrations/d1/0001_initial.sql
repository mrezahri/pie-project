-- BreakBite D1 (SQLite) migration v1
-- Converted from Supabase/PostgreSQL migrations for Cloudflare D1 deployment.
-- D1 does not support: ENUM types, triggers, RLS policies, SECURITY DEFINER functions,
-- or auth.users integration. Authorization is enforced in TanStack Start server functions.

-- Roles are stored as TEXT: 'student' | 'shop' | 'stand' | 'admin'

CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  display_name TEXT,
  class_tag TEXT,
  phone TEXT,
  shop_id TEXT,
  student_id TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_roles (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  UNIQUE(user_id, role)
);

CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  halal_approved INTEGER NOT NULL DEFAULT 0 CHECK (halal_approved IN (0,1)),
  contract_approved INTEGER NOT NULL DEFAULT 0 CHECK (contract_approved IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  cutoff_minutes INTEGER NOT NULL DEFAULT 15,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_allowlist (
  student_id TEXT PRIMARY KEY,
  display_name TEXT,
  class_tag TEXT,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0,1)),
  imported_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS class_groups (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  name TEXT NOT NULL UNIQUE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
);

CREATE TABLE IF NOT EXISTS schedules (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  group_id TEXT NOT NULL REFERENCES class_groups(id) ON DELETE CASCADE,
  weekday INTEGER NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  label TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1))
);

CREATE INDEX IF NOT EXISTS schedules_weekday_idx ON schedules(weekday);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  name TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  category TEXT NOT NULL,
  price REAL NOT NULL,
  emoji TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  hot_extra REAL DEFAULT 2,
  heatable INTEGER NOT NULL DEFAULT 0 CHECK (heatable IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  halal INTEGER NOT NULL DEFAULT 1 CHECK (halal IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS menu_items_shop_idx ON menu_items(shop_id);
CREATE INDEX IF NOT EXISTS menu_items_cat_idx ON menu_items(category);

CREATE TABLE IF NOT EXISTS inventory (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  item_id TEXT NOT NULL REFERENCES menu_items(id),
  break_id TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 50,
  UNIQUE(item_id, break_id)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  break_id TEXT NOT NULL,
  pickup_code TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'placed',
  total REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(student_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS orders_student_break_idx ON orders(student_id, break_id, status);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES menu_items(id),
  shop_id TEXT NOT NULL REFERENCES shops(id),
  quantity INTEGER NOT NULL,
  hot INTEGER NOT NULL DEFAULT 0 CHECK (hot IN (0,1)),
  unit_price REAL NOT NULL
);

CREATE INDEX IF NOT EXISTS order_items_order_idx ON order_items(order_id);

CREATE TABLE IF NOT EXISTS suborders (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  shop_id TEXT NOT NULL REFERENCES shops(id),
  status TEXT NOT NULL DEFAULT 'placed',
  UNIQUE(order_id, shop_id)
);

CREATE TABLE IF NOT EXISTS pickup_events (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
  staff_name TEXT NOT NULL,
  method TEXT NOT NULL,
  picked_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed data: class groups
INSERT INTO class_groups(id, name, active) VALUES ('all-students-group', 'All students', 1)
  ON CONFLICT(name) DO NOTHING;

-- Seed data: shops
INSERT INTO shops(id, name, halal_approved, contract_approved, active, cutoff_minutes) VALUES
  ('dar-msemen', 'Dar Msemen', 1, 1, 1, 15),
  ('campus-bites', 'Campus Bites', 1, 1, 1, 15),
  ('casa-grill', 'Casa Grill', 1, 1, 1, 15),
  ('green-fork', 'Green Fork', 1, 1, 1, 15),
  ('pause-cafe', 'Pause Café', 1, 1, 1, 15)
ON CONFLICT(id) DO NOTHING;

-- Seed data: schedules (weekdays 1-5, three breaks per day, for All students group)
INSERT INTO schedules(group_id, weekday, starts_at, ends_at, label, active)
SELECT 'all-students-group', w.weekday, d.a, d.b, d.c, 1
FROM (SELECT 1 AS weekday UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5) w
CROSS JOIN (
  SELECT '10:30' AS a, '10:45' AS b, 'Morning break' AS c
  UNION ALL SELECT '13:00', '13:30', 'Lunch break'
  UNION ALL SELECT '16:00', '16:15', 'Afternoon break'
) d
WHERE NOT EXISTS (SELECT 1 FROM schedules WHERE group_id = 'all-students-group');

-- Seed data: menu items (same catalog as PostgreSQL migrations)
INSERT INTO menu_items(id, shop_id, name, name_fr, name_ar, category, price, emoji, tags, hot_extra, heatable, active, halal) VALUES
  ('msemen-01','dar-msemen','Plain msemen','Msemen nature','مسمن عادي','Morning',3,'🫓','["vegetarian","gluten"]',2,1,1,1),
  ('msemen-02','dar-msemen','Stuffed msemen','Msemen farci','مسمن محشي','Morning',7,'🥙','["hot","gluten"]',2,1,1,1),
  ('baghrir-01','dar-msemen','Baghrir & honey','Baghrir au miel','بغرير بالعسل','Morning',6,'🥞','["vegetarian","gluten"]',2,1,1,1),
  ('harcha-01','dar-msemen','Harcha','Harcha','حرشة','Morning',5,'🫓','["vegetarian","gluten"]',2,1,1,1),
  ('croissant-01','pause-cafe','Croissant','Croissant','كرواصة','Morning',5,'🥐','["vegetarian","gluten"]',0,0,1,1),
  ('pain-choc-01','pause-cafe','Pain au chocolat','Pain au chocolat','كرواصة بالشوكولاتة','Morning',5,'🍫','["vegetarian","gluten"]',0,0,1,1),
  ('tuna-01','campus-bites','Tuna sandwich','Sandwich au thon','ساندويتش بالتونة','Sandwich',12,'🥪','["cold","gluten"]',0,0,1,1),
  ('chicken-mayo-01','campus-bites','Chicken mayo','Poulet-mayo','دجاج بالمايونيز','Sandwich',14,'🥪','["cold","gluten"]',0,0,1,1),
  ('kefta-01','casa-grill','Kefta sandwich','Sandwich kefta','ساندويتش كفتة','Sandwich',15,'🥙','["hot","gluten"]',3,1,1,1),
  ('turkey-cheese-01','campus-bites','Turkey & cheese','Dinde-fromage','ديك رومي وجبن','Sandwich',14,'🥪','["cold","gluten"]',0,0,1,1),
  ('egg-olives-01','green-fork','Egg & olives','Œuf & olives','بيض وزيتون','Sandwich',10,'🥪','["vegetarian","cold","gluten"]',0,0,1,1),
  ('sardine-01','campus-bites','Sardine sandwich','Sandwich sardines','ساندويتش سردين','Sandwich',12,'🐟','["cold","gluten"]',0,0,1,1),
  ('falafel-01','green-fork','Falafel veggie','Falafel veggie','فلافل نباتي','Sandwich',12,'🧆','["vegetarian","cold","gluten"]',0,0,1,1),
  ('hot-kefta-01','casa-grill','Hot kefta sandwich','Sandwich kefta chaud','ساندويتش كفتة ساخن','Hot',18,'🥙','["hot","gluten"]',3,1,1,1),
  ('shawarma-01','casa-grill','Chicken shawarma','Shawarma poulet','شاورما الدجاج','Hot',18,'🌯','["hot","gluten"]',3,1,1,1),
  ('panini-01','casa-grill','Chicken-cheese panini','Panini poulet-fromage','بانيني دجاج وجبن','Hot',17,'🥪','["hot","gluten"]',3,1,1,1),
  ('bechkito-01','casa-grill','Bechkito','Bechkito','بشكيتو','Hot',10,'🍗','["hot"]',2,1,1,1),
  ('hotdog-01','casa-grill','Halal hot dog','Hot dog halal','هوت دوغ حلال','Hot',12,'🌭','["hot","gluten"]',2,1,1,1),
  ('tacos-01','casa-grill','Small chicken tacos','Petit tacos poulet','طاكوس دجاج صغير','Hot',20,'🌮','["hot","gluten"]',3,1,1,1),
  ('burger-01','casa-grill','Classic burger','Burger classique','برغر كلاسيكي','Hot',20,'🍔','["hot","gluten"]',3,1,1,1),
  ('fries-01','casa-grill','Fries','Frites','بطاطس مقلية','Hot',8,'🍟','["vegetarian","hot"]',2,1,1,1),
  ('nuggets-01','casa-grill','Nuggets · 6 pcs','Nuggets · 6 pièces','ناجتس · ٦ قطع','Hot',15,'🍗','["hot","gluten"]',3,1,1,1),
  ('pizza-01','casa-grill','Pizza slice','Part de pizza','قطعة بيتزا','Hot',8,'🍕','["hot","gluten"]',2,1,1,1),
  ('pasta-01','green-fork','Pasta cup','Pâtes en cup','كوب مكرونة','Hot',15,'🍝','["hot","gluten"]',2,1,1,1),
  ('rice-box-01','green-fork','Chicken rice box','Riz au poulet','علبة أرز بالدجاج','Hot',20,'🍱','["hot"]',3,1,1,1),
  ('harira-01','dar-msemen','Harira','Harira','حريرة','Soup',6,'🍲','["hot"]',2,1,1,1),
  ('lentil-01','green-fork','Lentil soup','Soupe de lentilles','شوربة العدس','Soup',6,'🥣','["vegetarian","hot"]',2,1,1,1),
  ('moroccan-salad-01','green-fork','Moroccan salad','Salade marocaine','سلطة مغربية','Salad',8,'🥗','["vegetarian","cold"]',0,0,1,1),
  ('tuna-salad-01','green-fork','Tuna salad','Salade au thon','سلطة التونة','Salad',14,'🥗','["cold"]',0,0,1,1),
  ('pasta-salad-01','green-fork','Pasta salad','Salade de pâtes','سلطة المعكرونة','Salad',12,'🥗','["vegetarian","cold","gluten"]',0,0,1,1),
  ('fruit-salad-01','green-fork','Fruit salad','Salade de fruits','سلطة فواكه','Salad',10,'🍇','["vegetarian","cold"]',0,0,1,1),
  ('cake-01','pause-cafe','Cake slice','Part de gâteau','قطعة كيك','Sweet',6,'🍰','["vegetarian","gluten"]',0,0,1,1),
  ('donut-01','pause-cafe','Donut','Donut','دونات','Sweet',5,'🍩','["vegetarian","gluten"]',0,0,1,1),
  ('cookies-01','pause-cafe','Cookies','Cookies','بسكويت','Sweet',3,'🍪','["vegetarian","gluten","nuts"]',0,0,1,1),
  ('yogurt-01','pause-cafe','Yogurt','Yaourt','زبادي','Sweet',4,'🥛','["vegetarian","cold"]',0,0,1,1),
  ('fruit-01','green-fork','Seasonal fruit','Fruit de saison','فاكهة موسمية','Sweet',3,'🍊','["vegetarian","cold"]',0,0,1,1),
  ('water-01','pause-cafe','Water','Eau','ماء','Drink',3,'💧','["cold"]',0,0,1,1),
  ('soda-01','pause-cafe','Soda','Soda','مشروب غازي','Drink',6,'🥤','["cold"]',0,0,1,1),
  ('orange-juice-01','pause-cafe','Fresh orange juice','Jus d orange frais','عصير برتقال طازج','Drink',10,'🍊','["cold"]',0,0,1,1),
  ('avocado-01','pause-cafe','Avocado smoothie','Smoothie avocat','سموثي أفوكادو','Drink',15,'🥑','["cold"]',0,0,1,1),
  ('milk-01','pause-cafe','Milk','Lait','زبادي','Sweet',5,'🥛','["vegetarian","cold"]',0,0,1,1),
  ('mint-tea-01','pause-cafe','Mint tea','Thé à la menthe','شاي بالنعناع','Drink',5,'🍵','["hot"]',2,1,1,1),
  ('coffee-01','pause-cafe','Coffee','Café','قهوة','Drink',7,'☕','["hot"]',2,1,1,1),
  ('cafe-lait-01','pause-cafe','Café au lait','Café au lait','قهوة بالحليب','Drink',8,'☕','["hot"]',2,1,1,1)
ON CONFLICT(id) DO NOTHING;
