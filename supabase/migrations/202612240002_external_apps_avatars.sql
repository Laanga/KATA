-- Las aplicaciones externas no pueden leer, subir ni borrar archivos.
CREATE POLICY kata_external_apps_none ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
  USING ((select auth.jwt()->>'client_id') IS NULL)
  WITH CHECK ((select auth.jwt()->>'client_id') IS NULL);
