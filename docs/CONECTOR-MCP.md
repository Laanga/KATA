# Conector MCP personal (ChatGPT, Claude)

`/api/mcp/<KATA_MCP_SECRET>` es un servidor MCP (Streamable HTTP, sin sesiones) que da acceso a la biblioteca de **una sola cuenta**: la de `KATA_MCP_USER_ID`. Está pensado para uso personal; el de todos los usuarios se describe en [MCP.md](MCP.md).

## Herramientas

| Herramienta | Tipo | Qué hace |
| --- | --- | --- |
| `kata_profile` | Lectura | Totales, géneros favoritos, mejor y peor valorados, en curso, pendientes, terminados y abandonados |
| `kata_search_library` | Lectura | Filtra por tipo, estado, texto, género y nota; devuelve los `id` |
| `kata_list_collections` | Lectura | Colecciones con sus títulos |
| `kata_search_catalog` | Lectura | Busca en TMDB, IGDB y Google Books/Open Library e indica si ya está en la biblioteca |
| `kata_add_item` | Escritura | Añade un título; completa portada, año y géneros desde el catálogo y evita duplicados |
| `kata_update_item` | Escritura | Cambia estado, nota o reseña |
| `kata_add_to_collection` | Escritura | Añade un título a una colección (puede crearla) |
| `kata_remove_from_collection` | Escritura | Quita un título de una colección |

No hay herramienta de borrado de títulos.

## Configuración

Variables solo de servidor (nunca `NEXT_PUBLIC_*`):

- `SUPABASE_SECRET_KEY`: clave secreta de Supabase (*Project Settings → API Keys → Secret keys*). También vale la heredada `SUPABASE_SERVICE_ROLE_KEY`. Ignora RLS, por eso todas las consultas del conector filtran por `KATA_MCP_USER_ID`.
- `KATA_MCP_SECRET`: al menos 32 caracteres aleatorios (`openssl rand -hex 32`). Es la única protección del endpoint: quien tenga la URL tiene acceso a la biblioteca.
- `KATA_MCP_USER_ID`: UUID de la cuenta (*Authentication → Users* en Supabase).

Sin las tres variables, la ruta responde 404.

## ChatGPT

En ChatGPT web: *Complementos → Añadir → Añadir servidor MCP personalizado*.

- Conexión: URL del servidor `https://<dominio>/api/mcp/<KATA_MCP_SECRET>`.
- Autenticación: sin autenticación (el secreto va en la URL).

ChatGPT pide confirmación antes de usar las herramientas de escritura. Si cambias las herramientas, actualiza el complemento desde sus ajustes para que relea la lista.

## Revocar el acceso

Cambia `KATA_MCP_SECRET` en Vercel y vuelve a desplegar: la URL anterior deja de funcionar. Para desactivarlo del todo, borra la variable.
