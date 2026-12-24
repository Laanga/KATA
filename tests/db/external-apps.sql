\set ON_ERROR_STOP on
-- Qué puede hacer el token de una aplicación externa si llama directamente a la base de datos.
BEGIN;
INSERT INTO auth.users(id) VALUES ('44444444-4444-4444-4444-444444444444'),('55555555-5555-5555-5555-555555555555');
INSERT INTO auth.sessions(id,user_id) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','44444444-4444-4444-4444-444444444444'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','55555555-5555-5555-5555-555555555555');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','55555555-5555-5555-5555-555555555555',true);
SELECT set_config('request.jwt.claims','{"sub":"55555555-5555-5555-5555-555555555555"}',true);
INSERT INTO public.media_items(user_id,type,title,status) VALUES(auth.uid(),'BOOK','Ajeno','READING');
SELECT set_config('request.jwt.claim.sub','44444444-4444-4444-4444-444444444444',true);
SELECT set_config('request.jwt.claims','{"sub":"44444444-4444-4444-4444-444444444444"}',true);
INSERT INTO public.media_items(user_id,type,title,status) VALUES(auth.uid(),'BOOK','Propio','READING');
INSERT INTO public.collections(user_id,name) VALUES(auth.uid(),'Favoritos');
INSERT INTO public.user_preferences(user_id) VALUES(auth.uid()) ON CONFLICT DO NOTHING;
DO $$ BEGIN
 IF public.mcp_access() <> 'revoked' THEN RAISE EXCEPTION 'A web session must not use the connector'; END IF;
END $$;

SELECT set_config('request.jwt.claims','{"sub":"44444444-4444-4444-4444-444444444444","client_id":"app","session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',true);
DO $$ DECLARE n integer; book uuid; col uuid; BEGIN
 IF public.mcp_access() <> 'ok' THEN RAISE EXCEPTION 'Connected app rejected'; END IF;
 IF (SELECT array_agg(title) FROM public.media_items) <> ARRAY['Propio'] THEN RAISE EXCEPTION 'Wrong library'; END IF;
 -- Lo que ofrecen las herramientas sigue funcionando.
 INSERT INTO public.media_items(user_id,type,title,status) VALUES(auth.uid(),'BOOK','Nuevo','READING') RETURNING id INTO book;
 UPDATE public.media_items SET rating=5 WHERE id=book; GET DIAGNOSTICS n = ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'App cannot update'; END IF;
 INSERT INTO public.collections(user_id,name) VALUES(auth.uid(),'Nueva') RETURNING id INTO col;
 INSERT INTO public.media_items_collections(media_item_id,collection_id) VALUES(book,col);
 DELETE FROM public.media_items_collections WHERE media_item_id=book; GET DIAGNOSTICS n = ROW_COUNT;
 IF n <> 1 THEN RAISE EXCEPTION 'App cannot remove from a collection'; END IF;
 -- Lo demás, no.
 DELETE FROM public.media_items; GET DIAGNOSTICS n = ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'App deleted titles'; END IF;
 DELETE FROM public.collections; GET DIAGNOSTICS n = ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'App deleted collections'; END IF;
 UPDATE public.collections SET name='x'; GET DIAGNOSTICS n = ROW_COUNT;
 IF n <> 0 THEN RAISE EXCEPTION 'App renamed collections'; END IF;
 PERFORM public.clear_library();
 PERFORM public.import_library('{"items":[],"collections":[]}',true);
 IF (SELECT count(*) FROM public.media_items) <> 2 OR (SELECT count(*) FROM public.collections) <> 2 THEN RAISE EXCEPTION 'App emptied the library'; END IF;
 IF EXISTS (SELECT 1 FROM public.user_preferences) THEN RAISE EXCEPTION 'App reads preferences'; END IF;
 BEGIN
  INSERT INTO public.media_items(user_id,type,title,status) VALUES('55555555-5555-5555-5555-555555555555','BOOK','X','READING');
  RAISE EXCEPTION 'App wrote in another library';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 FOR i IN 1..200 LOOP EXIT WHEN public.mcp_access() = 'limited'; IF i = 200 THEN RAISE EXCEPTION 'No limit'; END IF; END LOOP;
END $$;

-- Sesión de otra persona o revocada: el token deja de servir aunque no haya caducado.
SELECT set_config('request.jwt.claims','{"sub":"44444444-4444-4444-4444-444444444444","client_id":"app","session_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}',true);
DO $$ BEGIN
 IF public.mcp_access() <> 'revoked' THEN RAISE EXCEPTION 'Foreign session accepted'; END IF;
END $$;
RESET ROLE;
DELETE FROM auth.sessions WHERE id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims','{"sub":"44444444-4444-4444-4444-444444444444","client_id":"app","session_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}',true);
DO $$ BEGIN
 IF public.mcp_access() <> 'revoked' THEN RAISE EXCEPTION 'Revoked app accepted'; END IF;
 IF EXISTS (SELECT 1 FROM public.media_items) THEN RAISE EXCEPTION 'Revoked app reads the library'; END IF;
END $$;
-- La web conserva todos sus permisos.
SELECT set_config('request.jwt.claims','{"sub":"44444444-4444-4444-4444-444444444444"}',true);
DO $$ BEGIN
 PERFORM public.clear_library();
 IF EXISTS (SELECT 1 FROM public.media_items) THEN RAISE EXCEPTION 'The owner cannot clear the library'; END IF;
END $$;
RESET ROLE;
ROLLBACK;
\echo 'External app permission checks passed'
