import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || 'https://veyora-travels.pages.dev';
  const paths = ['', '/about/', '/travel/', '/destinations/', '/study-abroad/', '/visa-assistance/', '/opportunities/', '/contact/', '/terms/', '/privacy/'];
  return paths.map((path) => ({
    url: `${base}${path}`,
    changeFrequency: path === '/opportunities/' ? 'daily' : 'monthly',
    priority: path === '' ? 1 : 0.7,
  }));
}
