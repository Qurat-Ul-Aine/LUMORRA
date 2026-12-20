import { Helmet } from 'react-helmet-async';
import { STORE_CONFIG } from '@/src/config/store';
import { SITE_IMAGES } from '@/src/data/images';

interface SeoHeadProps {
  title?: string;
  description?: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product';
  ogImage?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

export function SeoHead({
  title,
  description = 'Independent apparel, leather goods, botanical skincare, and home objects vetted for fabric, craft, and 30-day tracked returns.',
  canonicalPath,
  ogType = 'website',
  ogImage = SITE_IMAGES.ogDefault.url,
  noindex = false,
  jsonLd,
}: SeoHeadProps) {
  const fullTitle = title
    ? `${title} | ${STORE_CONFIG.brandName}`
    : `${STORE_CONFIG.brandName} — Independent Fashion, Accessories & Home Goods`;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://lumora.store';
  const currentPath =
    canonicalPath ??
    (typeof window !== 'undefined' ? window.location.pathname : '/');
  const canonicalUrl = `${origin}${currentPath}`;
  const absoluteImage = ogImage.startsWith('http') ? ogImage : `${origin}${ogImage}`;

  const schemas = jsonLd
    ? Array.isArray(jsonLd)
      ? jsonLd
      : [jsonLd]
    : [];

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonicalUrl} />
      {noindex && <meta name="robots" content="noindex,nofollow" />}

      <meta property="og:site_name" content={STORE_CONFIG.brandName} />
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonicalUrl} />
      <meta property="og:image" content={absoluteImage} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={absoluteImage} />

      {schemas.map((schema, idx) => (
        <script key={idx} type="application/ld+json">
          {JSON.stringify(schema)}
        </script>
      ))}
    </Helmet>
  );
}
