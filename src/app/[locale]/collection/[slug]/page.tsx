import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import ProductListing from '@/components/ProductListing';
import { getCollectionBySlug, listProducts } from '@/lib/catalog';
import { getRates, getVisitorCountry } from '@/lib/currency';
import { parseFilters, type RawSearchParams } from '@/lib/filters';
import { absoluteUrl, langAlternates, pick } from '@/lib/site';
import { flatQuery } from '@/lib/query';

// Reads the request (filters in the URL, the signed-in user or cookies), so it is rendered
// for every request rather than cached.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<RawSearchParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const c = await getCollectionBySlug(slug);
  if (!c) return { title: (await getTranslations({ locale, namespace: 'notFound' }))('pageTitle') };
  const title = pick(locale, c.nameEn, c.nameAr);
  const description = pick(locale, c.descriptionEn, c.descriptionAr) ?? undefined;
  const path = `/collection/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: absoluteUrl(path, locale), languages: langAlternates(path) },
    openGraph: { title, description, url: absoluteUrl(path, locale), images: c.image ? [{ url: c.image }] : undefined },
  };
}

export default async function CollectionPage({ params, searchParams }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const collection = await getCollectionBySlug(slug);
  if (!collection) notFound(); // only unknown slugs 404

  const sp = await searchParams;
  const [country, rates, firstPage, tc] = await Promise.all([
    getVisitorCountry(),
    getRates(),
    listProducts({ collection: slug, pageSize: 24, sort: 'best-selling' }),
    getTranslations({ locale, namespace: 'common' }),
  ]);
  const filters = { ...parseFilters(sp, country.currency, rates), collection: slug, pageSize: 12 };
  const name = pick(locale, collection.nameEn, collection.nameAr);

  // Structured data: breadcrumb trail and the collection's products
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: tc('home'), item: absoluteUrl('/', locale) },
        { '@type': 'ListItem', position: 2, name, item: absoluteUrl(`/collection/${slug}`, locale) },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name,
      numberOfItems: firstPage.total,
      itemListElement: firstPage.items.map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: pick(locale, p.nameEn, p.nameAr),
        url: absoluteUrl(`/product/${p.slug}`, locale),
      })),
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ProductListing title={name} filters={filters} baseQuery={flatQuery(sp)} basePath={`/collection/${slug}`} />
    </>
  );
}
