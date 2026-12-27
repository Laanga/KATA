import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/utils/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/auth/', '/oauth/', '/mcp'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
