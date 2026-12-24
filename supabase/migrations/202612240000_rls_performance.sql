-- Rendimiento de RLS e índices. No cambia quién puede ver o modificar cada fila.
-- (select auth.uid()) se evalúa una vez por consulta en lugar de una vez por fila, y
-- TO authenticated evita evaluar las políticas para visitantes sin sesión.
BEGIN;
ALTER POLICY "Users can view their own media items" ON public.media_items
  TO authenticated USING ((select auth.uid()) = user_id);
ALTER POLICY "Users can insert their own media items" ON public.media_items
  TO authenticated WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users can update their own media items" ON public.media_items
  TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users can delete their own media items" ON public.media_items
  TO authenticated USING ((select auth.uid()) = user_id);

ALTER POLICY "Users can view their own collections" ON public.collections
  TO authenticated USING ((select auth.uid()) = user_id);
ALTER POLICY "Users can insert their own collections" ON public.collections
  TO authenticated WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users can update their own collections" ON public.collections
  TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Users can delete their own collections" ON public.collections
  TO authenticated USING ((select auth.uid()) = user_id);

ALTER POLICY "Users can view collection relationships for their own items"
  ON public.media_items_collections TO authenticated USING (
    EXISTS (SELECT 1 FROM public.media_items m
      WHERE m.id = media_item_id AND m.user_id = (select auth.uid())));
ALTER POLICY "Users can insert collection relationships for their own items"
  ON public.media_items_collections TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM public.media_items m
      WHERE m.id = media_item_id AND m.user_id = (select auth.uid()))
    AND EXISTS (SELECT 1 FROM public.collections c
      WHERE c.id = collection_id AND c.user_id = (select auth.uid())));
ALTER POLICY "Users can delete collection relationships for their own items"
  ON public.media_items_collections TO authenticated USING (
    EXISTS (SELECT 1 FROM public.media_items m
      WHERE m.id = media_item_id AND m.user_id = (select auth.uid())));

ALTER POLICY preferences_select ON public.user_preferences USING (user_id = (select auth.uid()));
ALTER POLICY preferences_insert ON public.user_preferences WITH CHECK (user_id = (select auth.uid()));
ALTER POLICY preferences_update ON public.user_preferences
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

-- La app siempre carga por usuario y fecha: un índice compuesto sirve filtro y orden.
CREATE INDEX IF NOT EXISTS idx_media_items_user_created
  ON public.media_items (user_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS idx_collections_user_created
  ON public.collections (user_id, created_at DESC, id);
-- Ya existe en el esquema base; se asegura aquí porque sustituye al de collection_id.
CREATE INDEX IF NOT EXISTS idx_media_items_collections_composite
  ON public.media_items_collections (collection_id, media_item_id);
CREATE INDEX IF NOT EXISTS idx_user_preferences_first_item
  ON public.user_preferences (first_item_id);
-- Cubiertos por los anteriores o por UNIQUE(media_item_id, collection_id), o nunca usados
-- solos: solo encarecían cada escritura.
DROP INDEX IF EXISTS public.idx_media_items_user_id;
DROP INDEX IF EXISTS public.idx_media_items_type;
DROP INDEX IF EXISTS public.idx_media_items_status;
DROP INDEX IF EXISTS public.idx_media_items_rating;
DROP INDEX IF EXISTS public.idx_media_items_created_at;
DROP INDEX IF EXISTS public.idx_collections_user_id;
DROP INDEX IF EXISTS public.idx_collections_created_at;
DROP INDEX IF EXISTS public.idx_media_items_collections_media_item_id;
DROP INDEX IF EXISTS public.idx_media_items_collections_collection_id;

ALTER FUNCTION public.handle_updated_at() SET search_path = '';
COMMIT;
