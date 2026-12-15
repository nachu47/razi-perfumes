import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { getRates } from '@/lib/currency';
import { getCollections } from '@/lib/catalog';
import { SITE_URL, absoluteUrl } from '@/lib/site';
import StoreProvider from '@/components/providers/StoreProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CountryModal from '@/components/CountryModal';
import Splash, { splashBootScript } from '@/components/Splash';
import { CartDrawer, SearchDrawer, ShopMenuDrawer } from '@/components/Drawers';
import '../globals.css';

// The layout is the same for every visitor: country, login, cart and wishlist load in the
// browser (StoreProvider). That lets catalogue pages be cached (ISR) instead of rendered on
// every request. No locales are prerendered at build time, so the build never touches the
// database; each page is rendered on its first visit and then served from cache.
export function generateStaticParams() {
  return [];
}

export const viewport: Viewport = { themeColor: '#120F0D', width: 'device-width', initialScale: 1 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t('title'), template: `%s | ${locale === 'ar' ? 'رازي للعطور' : 'Razi Perfumes'}` },
    description: t('description'),
    keywords: ['Razi Perfumes', 'luxury perfume', 'Arabian fragrance', 'Kuwait', 'oud', 'signature collection', 'عطور', 'رازي'],
    alternates: {
      canonical: absoluteUrl('/', locale),
      languages: { en: absoluteUrl('/', 'en'), ar: absoluteUrl('/', 'ar'), 'x-default': absoluteUrl('/', 'en') },
    },
    openGraph: {
      type: 'website',
      siteName: locale === 'ar' ? 'رازي للعطور' : 'Razi Perfumes',
      locale: locale === 'ar' ? 'ar_KW' : 'en_US',
      title: t('title'),
      description: t('description'),
    },
    twitter: { card: 'summary_large_image', title: t('title'), description: t('description') },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [messages, rates, collections] = await Promise.all([getMessages(), getRates(), getCollections()]);

  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: splashBootScript }} />
      </head>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <StoreProvider rates={rates}>
            <div style={{ background: 'var(--ivory)', minHeight: '100vh', display: 'flex', flexDirection: 'column', overflowX: 'hidden', width: '100%' }}>
              <Splash />
              <Header />
              <main style={{ flex: 1 }}>{children}</main>
              <Suspense>
                <Footer />
                <CountryModal />
              </Suspense>
              <ShopMenuDrawer collections={collections} />
              <SearchDrawer />
              <CartDrawer />
            </div>
          </StoreProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
