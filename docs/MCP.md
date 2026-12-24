# MCP oficial de Kata

`/mcp` permite que cualquier persona conecte su biblioteca con Claude, ChatGPT u otro asistente compatible. Cada una entra con su cuenta y da permiso en una pantalla de Kata; no hay claves en la dirección. El [conector personal](CONECTOR-MCP.md) es independiente y se retirará cuando este se publique.

**Estado: apagado.** Sin `NEXT_PUBLIC_KATA_MCP=on`, `/mcp`, sus metadatos y la pantalla de permiso no están disponibles y Ajustes no muestra «Aplicaciones conectadas». La variable se fija al compilar: hay que volver a desplegar después de cambiarla.

## Cómo funciona

1. La aplicación llama a `/mcp` sin permiso y recibe un 401 que apunta a `/.well-known/oauth-protected-resource/mcp`.
2. Se registra en el servidor OAuth de Supabase y abre la autorización, que lleva a `/oauth/consent`.
3. Si falta iniciar sesión, crear la cuenta o elegir nombre, `src/proxy.ts` guarda el intento 10 minutos en una cookie y lo retoma al llegar a `/home`.
4. La persona permite o cancela, y la aplicación recibe un token propio de esa cuenta.
5. En cada petición, `src/lib/mcp/auth.ts` comprueba firma, emisor y `client_id`, y `mcp_access()` que la conexión siga vigente y no supere 120 solicitudes por minuto (límite compartido con la web).

## Qué puede hacer una aplicación conectada

El token también sirve para llamar directamente a la base de datos, así que los límites están en ella (`202612240001_external_apps.sql`), no solo en las herramientas:

- Puede leer la biblioteca, añadir y modificar títulos, crear colecciones y organizar títulos en ellas.
- No puede borrar títulos ni colecciones, vaciar o reemplazar la biblioteca, ver preferencias ni usar los avatares.
- Al desconectarla en Ajustes deja de tener acceso en el momento, aunque su token no haya caducado.

Supabase no escribe el recurso en `aud`; lo que distingue estos tokens de una sesión web es `client_id`.

## Publicarlo

1. Hacer una copia de seguridad y aplicar en Supabase `202612240001_external_apps.sql` y `202612240002_external_apps_avatars.sql`.
2. En Supabase, *Authentication → OAuth Server*: activarlo, permitir el registro dinámico de clientes y poner `/oauth/consent` como ruta de autorización. *Site URL* debe ser la dirección pública de Kata.
3. Definir `NEXT_PUBLIC_KATA_MCP=on` en Vercel y desplegar.
4. Conectar dos cuentas distintas desde Claude y ChatGPT (web y móvil), y comprobar que ninguna ve datos de la otra y que desconectar funciona.
5. Retirar el conector personal y sus variables: `KATA_MCP_SECRET`, `KATA_MCP_USER_ID` y `SUPABASE_SECRET_KEY`.

Antes de anunciarlo faltan las páginas de ayuda, privacidad, términos y soporte.

Para apagarlo, quitar la variable y desplegar. Con `KATA_MCP_TMDB=off`, los asistentes dejan de consultar el catálogo de películas y series sin afectar a la web ni al resto de herramientas.
