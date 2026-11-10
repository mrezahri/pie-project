CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.breakbite_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(auth.uid() = _user_id, false)
    AND EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = _user_id
        AND role = _role
    );
$$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.breakbite_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.breakbite_role) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.is_shop_member(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_shop_member(text) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.can_shop_access_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_shop_access_order(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_assign_role(uuid, public.breakbite_role, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_assign_role(uuid, public.breakbite_role, text) TO authenticated;
REVOKE ALL ON FUNCTION public.admin_import_students(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_import_students(jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.cancel_order(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.claim_student_account(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_student_account(text, text, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.confirm_pickup(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_pickup(text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.create_order(uuid, jsonb, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order(uuid, jsonb, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.mark_order_at_stand(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_order_at_stand(text) TO authenticated;
REVOKE ALL ON FUNCTION public.pickup_queue() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pickup_queue() TO authenticated;
REVOKE ALL ON FUNCTION public.shop_order_queue(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shop_order_queue(text) TO authenticated;
REVOKE ALL ON FUNCTION public.update_shop_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_shop_order(uuid, text) TO authenticated;