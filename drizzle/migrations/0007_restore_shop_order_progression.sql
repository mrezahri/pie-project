CREATE OR REPLACE FUNCTION public.update_shop_order(p_id uuid, p_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE s public.suborders%ROWTYPE;
BEGIN
  SELECT * INTO s FROM public.suborders WHERE id = p_id FOR UPDATE;
  IF NOT FOUND OR NOT (public.has_role(auth.uid(), 'admin') OR (public.has_role(auth.uid(), 'shop') AND public.is_shop_member(s.shop_id))) THEN
    RAISE EXCEPTION 'Shop access required';
  END IF;
  IF NOT (
    (s.status = 'placed' AND p_status = 'accepted')
    OR (s.status = 'accepted' AND p_status IN ('preparing', 'ready'))
    OR (s.status = 'preparing' AND p_status = 'ready')
  ) THEN
    RAISE EXCEPTION 'Invalid status change';
  END IF;
  UPDATE public.suborders SET status = p_status WHERE id = p_id;
  UPDATE public.orders o
  SET status = CASE
    WHEN EXISTS (
      SELECT 1 FROM public.suborders x
      WHERE x.order_id = o.id AND x.status NOT IN ('dispatched', 'at_stand', 'picked_up')
    ) THEN 'preparing'
    ELSE 'dispatched'
  END
  WHERE o.id = s.order_id AND o.status NOT IN ('at_stand', 'picked_up', 'cancelled');
END
$function$;