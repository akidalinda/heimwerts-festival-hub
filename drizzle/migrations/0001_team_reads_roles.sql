DROP POLICY "Read own roles or all as admin" ON public.user_roles;
CREATE POLICY "Read own roles, team reads all" ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_team((select auth.uid()))));