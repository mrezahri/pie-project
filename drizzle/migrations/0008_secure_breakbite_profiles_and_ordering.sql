REVOKE INSERT, UPDATE, DELETE ON TABLE public.profiles FROM authenticated;
DROP POLICY IF EXISTS "Update own profile" ON public.profiles;

CREATE OR REPLACE FUNCTION public.create_order(p_break_id uuid, p_items jsonb, p_idempotency_key uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  b public.upcoming_breaks%ROWTYPE;
  l jsonb;
  m public.menu_items%ROWTYPE;
  s public.shops%ROWTYPE;
  allow_row public.student_allowlist%ROWTYPE;
  oid uuid;
  code text;
  qty integer;
  heated boolean;
  unit numeric;
  total numeric := 0;
  stock integer;
  sid text;
  student_class text;
  linked_student_id text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'student') THEN
    RAISE EXCEPTION 'Student account required';
  END IF;

  SELECT class_tag, student_id INTO student_class, linked_student_id
  FROM public.profiles WHERE id = auth.uid();
  IF linked_student_id IS NULL THEN
    RAISE EXCEPTION 'Link your approved student account before ordering';
  END IF;
  SELECT * INTO allow_row FROM public.student_allowlist
  WHERE student_id = trim(linked_student_id) AND enabled;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Student access is not active';
  END IF;
  IF allow_row.class_tag IS NOT NULL AND lower(trim(allow_row.class_tag)) <> lower(trim(COALESCE(student_class, ''))) THEN
    RAISE EXCEPTION 'Student class does not match the active list';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Order request is missing its safety key';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text || ':order:' || p_idempotency_key::text, 0));
  SELECT id, pickup_code INTO oid, code FROM public.orders
  WHERE student_id = auth.uid() AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('id', oid, 'pickup_code', code);
  END IF;

  SELECT u.* INTO b
  FROM public.upcoming_breaks u
  JOIN public.class_groups g ON g.id = u.group_id AND g.active
  WHERE u.id = p_break_id AND u.active AND u.starts_at > now() AND u.ends_at > now()
    AND (g.name = 'All students' OR lower(g.name) = lower(COALESCE(student_class, '')));
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Choose an upcoming break for your class';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Your bag is empty';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_items) AS x(value)
    GROUP BY x.value->>'item_id' HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Each menu item may appear only once in an order';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(p_items) AS x(value)
    WHERE jsonb_typeof(x.value) <> 'object'
      OR COALESCE(x.value->>'item_id', '') = ''
      OR jsonb_typeof(x.value->'quantity') <> 'number'
      OR (x.value->>'quantity') !~ '^[0-9]+$'
      OR (x.value->>'quantity')::integer < 1
      OR (x.value->>'quantity')::integer > 10
      OR (x.value ? 'hot' AND jsonb_typeof(x.value->'hot') <> 'boolean')
  ) THEN
    RAISE EXCEPTION 'Each item must have a valid ID, quantity from 1 to 10, and a true/false hot choice';
  END IF;
  IF (
    SELECT count(*) FROM public.orders
    WHERE student_id = auth.uid() AND break_id = p_break_id
      AND status NOT IN ('picked_up', 'cancelled', 'missed')
  ) >= 2 THEN
    RAISE EXCEPTION 'Maximum two active orders per break';
  END IF;

  FOR l IN SELECT x.value FROM jsonb_array_elements(p_items) AS x(value) ORDER BY x.value->>'item_id' LOOP
    qty := (l->>'quantity')::integer;
    heated := COALESCE((l->>'hot')::boolean, false);
    SELECT * INTO m FROM public.menu_items WHERE id = l->>'item_id' AND active AND halal;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Menu item unavailable';
    END IF;
    SELECT * INTO s FROM public.shops
    WHERE id = m.shop_id AND active AND halal_approved AND contract_approved;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Shop is not approved';
    END IF;
    IF now() >= b.starts_at - make_interval(mins => s.cutoff_minutes) THEN
      RAISE EXCEPTION 'Ordering has closed';
    END IF;
    IF heated AND NOT m.heatable THEN
      RAISE EXCEPTION 'Hot option unavailable';
    END IF;
    unit := m.price + CASE WHEN heated THEN m.hot_extra ELSE 0 END;
    IF unit > 20 THEN
      RAISE EXCEPTION 'Maximum item price is 20 MAD';
    END IF;
    INSERT INTO public.inventory(item_id, break_id, stock)
    VALUES (m.id, p_break_id, 50) ON CONFLICT (item_id, break_id) DO NOTHING;
    UPDATE public.inventory SET stock = stock - qty
    WHERE item_id = m.id AND break_id = p_break_id AND stock >= qty
    RETURNING stock INTO stock;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Not enough stock';
    END IF;
    total := total + unit * qty;
  END LOOP;

  LOOP
    code := lpad(floor(random() * 1000000)::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE pickup_code = code);
  END LOOP;
  INSERT INTO public.orders(student_id, break_id, pickup_code, idempotency_key, status, total)
  VALUES (auth.uid(), p_break_id, code, p_idempotency_key, 'placed', total)
  RETURNING id INTO oid;

  FOR l IN SELECT x.value FROM jsonb_array_elements(p_items) AS x(value) ORDER BY x.value->>'item_id' LOOP
    SELECT * INTO m FROM public.menu_items WHERE id = l->>'item_id';
    qty := (l->>'quantity')::integer;
    heated := COALESCE((l->>'hot')::boolean, false);
    unit := m.price + CASE WHEN heated THEN m.hot_extra ELSE 0 END;
    INSERT INTO public.order_items(order_id, item_id, shop_id, quantity, hot, unit_price)
    VALUES (oid, m.id, m.shop_id, qty, heated, unit);
  END LOOP;
  FOR sid IN
    SELECT DISTINCT m.shop_id FROM jsonb_array_elements(p_items) AS x(value)
    JOIN public.menu_items m ON m.id = x.value->>'item_id'
  LOOP
    INSERT INTO public.suborders(order_id, shop_id) VALUES (oid, sid);
  END LOOP;

  RETURN jsonb_build_object('id', oid, 'pickup_code', code, 'total', total, 'status', 'placed');
END
$function$;
REVOKE ALL ON FUNCTION public.create_order(uuid, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order(uuid, jsonb, uuid) TO authenticated;