ALTER TABLE public.site_content ADD COLUMN is_public boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.site_content.is_public IS 'Controls whether this website text can be read by visitors.';

DROP POLICY "Public reads content" ON public.site_content;
CREATE POLICY "Public reads content" ON public.site_content
  FOR SELECT TO anon USING (is_public);

DROP POLICY "Signed-in read content" ON public.site_content;
CREATE POLICY "Signed-in read content" ON public.site_content
  FOR SELECT TO authenticated
  USING (is_public OR (select public.has_role((select auth.uid()), 'admin')));