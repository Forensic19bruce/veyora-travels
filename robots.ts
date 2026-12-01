import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veyora-travels.pages.dev';
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/dashboard/', '/admin/'] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
