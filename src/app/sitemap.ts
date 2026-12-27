import type { MetadataRoute } from 'next';
import { mcpPublic } from '@/lib/mcp/config';
import { SITE_URL } from '@/lib/utils/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    '/',
    '/ayuda',
    ...(mcpPublic() ? ['/ayuda/conectar'] : []),
    '/privacidad',
    '/terminos',
  ].map((path) => ({ url: `${SITE_URL}${path}` }));
}
