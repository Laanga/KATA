-- Aplicaciones externas (Claude, ChatGPT…) conectadas con el servidor OAuth de Supabase.
-- Su token lleva `client_id` y sirve también para llamar directamente a la API de datos, no
-- solo a /mcp. Estas políticas RESTRICTIVE se suman a las existentes y limitan ese token a lo
-- que ofrecen las herramientas. Las sesiones normales de Kata no llevan `client_id`.
BEGIN;
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

-- Al revocar una conexión, Supabase borra su sesión, pero el token seguiría firmado hasta
-- caducar. Comprobar la sesión hace que la revocación sea inmediata.
CREATE FUNCTION private.external_app_active() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (auth.jwt()->>'client_id') IS NULL OR EXISTS (
    SELECT 1 FROM auth.sessions s
    WHERE s.id = (auth.jwt()->>'session_id')::uuid AND s.user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION private.external_app_active() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.external_app_active() TO authenticated;

CREATE POLICY external_apps_active ON public.media_items AS RESTRICTIVE FOR ALL TO authenticated
  USING ((select private.external_app_active())) WITH CHECK ((select private.external_app_active()));
CREATE POLICY external_apps_active ON public.collections AS RESTRICTIVE FOR ALL TO authenticated
  USING ((select private.external_app_active())) WITH CHECK ((select private.external_app_active()));
CREATE POLICY external_apps_active ON public.media_items_collections AS RESTRICTIVE FOR ALL TO authenticated
  USING ((select private.external_app_active())) WITH CHECK ((select private.external_app_active()));

-- Sin borrar títulos ni colecciones: clear_library() e import_library(…, true) se ejecutan con
-- los permisos de quien llama, así que tampoco pueden borrar nada.
CREATE POLICY external_apps_no_delete ON public.media_items AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((select auth.jwt()->>'client_id') IS NULL);
CREATE POLICY external_apps_no_delete ON public.collections AS RESTRICTIVE FOR DELETE TO authenticated
  USING ((select auth.jwt()->>'client_id') IS NULL);
CREATE POLICY external_apps_no_update ON public.collections AS RESTRICTIVE FOR UPDATE TO authenticated
  USING ((select auth.jwt()->>'client_id') IS NULL);
CREATE POLICY external_apps_none ON public.user_preferences AS RESTRICTIVE FOR ALL TO authenticated
  USING ((select auth.jwt()->>'client_id') IS NULL)
  WITH CHECK ((select auth.jwt()->>'client_id') IS NULL);

-- Una sola consulta por petición a /mcp: conexión vigente y límite de uso compartido.
CREATE FUNCTION public.mcp_access() RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR (auth.jwt()->>'client_id') IS NULL
    OR NOT private.external_app_active() THEN RETURN 'revoked'; END IF;
  IF NOT public.consume_api_request() THEN RETURN 'limited'; END IF;
  RETURN 'ok';
END;
$$;
REVOKE ALL ON FUNCTION public.mcp_access() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mcp_access() TO authenticated;
COMMIT;
