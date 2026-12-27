# MCP oficial de Kata

`https://kata.laanga.xyz/mcp` permite que cualquier persona conecte su biblioteca con Claude, ChatGPT u otro asistente compatible. Cada una entra con su cuenta y da permiso en una pantalla de Kata; no hay claves en la dirección. El [conector personal](CONECTOR-MCP.md) es independiente y se retirará cuando su dueño haya reconectado su asistente con este.

**Abierto a todas las cuentas desde el 27/12/2026.**

`KATA_MCP` decide quién puede usarlo. Es una variable solo de servidor; en Vercel hay que volver a desplegar después de cambiarla.

| Valor       | Efecto                                                                                                                                                                                                   |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sin definir | Apagado: `/mcp`, sus metadatos y la pantalla de permiso responden 404 y Ajustes no muestra nada.                                                                                                         |
| `test`      | Solo las cuentas de `KATA_MCP_TESTERS` (UUID separados por comas) pueden dar permiso, usar `/mcp` y ver «Aplicaciones conectadas». Para el resto no existe la pantalla de permiso y `/mcp` responde 403. |
| `on`        | Abierto a todas las cuentas. La portada y Ayuda lo presentan.                                                                                                                                            |

La guía para conectar está en `/ayuda/conectar` (404 mientras esté apagado). La portada, Ayuda y `sitemap.xml` se generan al compilar: solo lo mencionan si el despliegue se hizo con `KATA_MCP=on`.

## Cómo funciona

1. La aplicación llama a `/mcp` sin permiso y recibe un 401 que apunta a `/.well-known/oauth-protected-resource/mcp`.
2. Se registra en el servidor OAuth de Supabase y abre la autorización, que lleva a `/oauth/consent`.
3. Si falta iniciar sesión, crear la cuenta o elegir nombre, `src/proxy.ts` guarda el intento 10 minutos en una cookie y lo retoma al llegar a `/home`.
4. La persona permite o cancela, y la aplicación recibe un token propio de esa cuenta.
5. En cada petición, `src/lib/mcp/auth.ts` comprueba firma, emisor y `client_id`, que la cuenta tenga acceso según `KATA_MCP`, y con `mcp_access()` que la conexión siga vigente y no supere 120 solicitudes por minuto (límite compartido con la web).

## Qué puede hacer una aplicación conectada

El token también sirve para llamar directamente a la base de datos, así que los límites están en ella (`202612240001_external_apps.sql`), no solo en las herramientas:

- Puede leer la biblioteca, añadir y modificar títulos, crear colecciones y organizar títulos en ellas.
- Puede leer y apuntar por dónde va cada título: página, temporada y episodio u horas jugadas. Las películas solo se marcan como pendientes o vistas. `kata_update_item` recibe `progress`; lo que se omite se conserva y `null` lo borra.
- No puede borrar títulos ni colecciones, vaciar o reemplazar la biblioteca, ver preferencias ni usar los avatares.
- Al desconectarla en Ajustes deja de tener acceso en el momento, aunque su token no haya caducado.

Supabase no escribe el recurso en `aud`; lo que distingue estos tokens de una sesión web es `client_id`.

## Publicarlo

1. Hacer una copia de seguridad y aplicar en Supabase `202612240001_external_apps.sql` y `202612240002_external_apps_avatars.sql`. **Hecho el 25/12/2026.**
2. En Supabase, _Authentication → OAuth Server_: activarlo, permitir el registro dinámico de clientes y poner `/oauth/consent` como ruta de autorización. _Site URL_ debe ser la dirección pública de Kata. **Hecho el 25/12/2026.**
3. Definir `KATA_MCP=test` y `KATA_MCP_TESTERS` en Vercel y desplegar. **Hecho el 27/12/2026.**
4. Conectar dos cuentas distintas y comprobar que ninguna ve datos de la otra y que desconectar funciona. **Hecho el 27/12/2026** con el cliente oficial de MCP y con Claude Code; falta repetirlo desde claude.ai y ChatGPT.
5. Cambiar a `KATA_MCP=on` y desplegar. **Hecho el 27/12/2026.** `KATA_MCP_TESTERS` ya no tiene efecto y se puede borrar.
6. Pendiente: reconectar ChatGPT con `/mcp` y después retirar el conector personal y sus variables, `KATA_MCP_SECRET` y `KATA_MCP_USER_ID`. `SUPABASE_SECRET_KEY` se queda: la usa la eliminación de cuentas.

Para apagarlo, quitar `KATA_MCP` y desplegar. Con `KATA_MCP_TMDB=off`, los asistentes dejan de consultar el catálogo de películas y series sin afectar a la web ni al resto de herramientas.

## Probarlo en local

`scripts/test-mcp-oauth.mjs` recorre la conexión completa con un cliente MCP real: descubrimiento, registro, permiso, herramientas, aislamiento entre dos cuentas, renovación y desconexión. Crea y borra sus propias cuentas y solo acepta un Supabase local.

1. En `supabase/config.toml` de una copia desechable, añadir `[auth.oauth_server]` con `enabled = true`, `authorization_url_path = "/oauth/consent"` y `allow_dynamic_registration = true`, y apuntar `site_url` a la aplicación. Después, `npx supabase start`.
2. Arrancar Kata contra ese Supabase con `KATA_MCP=test` y `KATA_MCP_TESTERS=aaaaaaaa-0000-4000-8000-00000000000a,aaaaaaaa-0000-4000-8000-00000000000b`.
3. `npx supabase status -o json > /tmp/kata-local-supabase.json` y `KATA_APP_URL=http://localhost:3000 npm run test:mcp`.

Hace falta Supabase Auth 2.198 o posterior: antes, el token de una aplicación podía cambiar la contraseña o el nombre de la cuenta ([supabase/auth#2877](https://github.com/supabase/auth/issues/2877)). Producción usaba la 2.200.0 el 25/12/2026; se comprueba en `/auth/v1/health`. Si la CLI trae una versión anterior, la prueba falla en ese paso.
