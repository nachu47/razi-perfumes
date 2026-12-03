'use client';
import { useEffect, useState, useTransition, type FormEvent } from 'react';
import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import styles from './Footer.module.css';
import goldLogo from '../assets/logo-gold.png';
import Dropdown from './Dropdown';
import { useStore } from './providers/StoreProvider';
import { COUNTRIES, type CountryCode } from '@/lib/countries';
import { api } from '@/lib/client-api';
import { pick } from '@/lib/site';

type FooterLink = { href: string; key?: string; label?: string };

// Simple outline brand marks (24×24, currentColor)
const SOCIALS = [
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/raziperfumes/',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/raziperfumes/',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    ),
  },
  {
    label: 'TikTok',
    href: 'https://www.tiktok.com/@raziperfumes',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5" />
        <path d="M14 3c.4 2.9 2.3 4.7 5 5" />
      </svg>
    ),
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/company/razi-perfumes',
    icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M8 10.5V17M8 7.2v.1M12 17v-6.5M12 13.2c0-1.6 1-2.7 2.4-2.7S16.5 11.6 16.5 13v4" />
      </svg>
    ),
  },
];

const aboutLinks = [
  { href: '/about', key: 'aboutUs' },
  { href: '/our-story', key: 'ourStory' },
  { href: '/locations', key: 'locations' },
  { href: '/contact', key: 'contact' },
] as const;

// Shown until the live list loads (and if it fails)
const fallbackCollections: FooterLink[] = [
  { href: '/collection/signature', key: 'signature' },
  { href: '/shop?featured=1', key: 'luxury' },
  { href: '/collection/perfume-oil', key: 'perfumeOil' },
  { href: '/collection/gift-sets', key: 'sets' },
];

const policyLinks = [
  { href: '/terms', key: 'terms' },
  { href: '/shipping-policy', key: 'shipping' },
  { href: '/privacy-policy', key: 'privacy' },
  { href: '/return-policy', key: 'returns' },
] as const;

export function useSwitchLocale() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  return (next: 'en' | 'ar') => {
    const qs = searchParams.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { locale: next }));
  };
}

function NewsletterForm() {
  const t = useTranslations();
  const { toast } = useStore();
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/newsletter', { body: { email, website } });
      toast(t('toast.subscribed'));
      setEmail('');
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.genericError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={styles.newsletterForm}>
      <label className={styles.linkTitle} htmlFor="newsletter-email">
        {t('footer.newsletter')}
      </label>
      <p className={styles.newsletterHint}>{t('footer.newsletterText')}</p>
      <div className={styles.newsletterRow}>
        <input
          id="newsletter-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('footer.emailPlaceholder')}
          className={styles.newsletterInput}
          autoComplete="email"
        />
        <button type="submit" className={styles.newsletterBtn} disabled={busy}>
          {t('footer.subscribe')}
        </button>
      </div>
      {/* Honeypot for bots */}
      <input tabIndex={-1} autoComplete="off" className="visually-hidden" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
    </form>
  );
}

export default function Footer() {
  const t = useTranslations('footer');
  const locale = useLocale();
  const { country, setCountry } = useStore();
  const switchLocale = useSwitchLocale();
  const [activeSection, setActiveSection] = useState<string | null>(null);

  const toggleSection = (name: string) => setActiveSection(activeSection === name ? null : name);

  // Collections come from the admin, so new ones appear in the footer automatically
  const [collectionLinks, setCollectionLinks] = useState<FooterLink[]>(fallbackCollections);
  useEffect(() => {
    api<{ slug: string; nameEn: string; nameAr: string }[]>('/api/collections')
      .then((list) => {
        if (list.length) setCollectionLinks([{ href: '/shop?featured=1', key: 'luxury' }, ...list.map((c) => ({ href: `/collection/${c.slug}`, label: pick(locale, c.nameEn, c.nameAr) }))]);
      })
      .catch(() => {});
  }, [locale]);

  const socials = (
    <div className={styles.socials}>
      {SOCIALS.map((s) => (
        <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}>
          {s.icon}
        </a>
      ))}
    </div>
  );

  const list = (links: readonly FooterLink[]) => (
    <ul className={styles.linkList}>
      {links.map((l) => (
        <li key={l.href}>
          <Link href={l.href}>{l.label ?? t(l.key!)}</Link>
        </li>
      ))}
    </ul>
  );

  const accordion = (id: string, title: string, links: readonly FooterLink[]) => (
    <div className={styles.accordionSection}>
      <button className={styles.accordionHeader} onClick={() => toggleSection(id)} aria-expanded={activeSection === id}>
        <span>{title}</span>
        <span className={`${styles.chevron} ${activeSection === id ? styles.chevronOpen : ''}`}>▼</span>
      </button>
      <div className={`${styles.accordionContent} ${activeSection === id ? styles.accordionContentOpen : ''}`}>{list(links)}</div>
    </div>
  );

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        {/* DESKTOP VIEW */}
        <div className={styles.desktopLayout}>
          <div className={styles.column}>
            <div className={styles.logoWrap}>
              <Image src={goldLogo} alt="Razi Perfumes" className={styles.footerLogo} />
            </div>
            <p className={styles.newsletterText}>{t('tagline')}</p>
            {socials}
            <NewsletterForm />
          </div>

          <div className={styles.linksColumn}>
            <h4 className={styles.linkTitle}>{t('about')}</h4>
            {list(aboutLinks)}
          </div>
          <div className={styles.linksColumn}>
            <h4 className={styles.linkTitle}>{t('collections')}</h4>
            {list(collectionLinks)}
          </div>
          <div className={styles.linksColumn}>
            <h4 className={styles.linkTitle}>{t('policies')}</h4>
            {list(policyLinks)}
          </div>
        </div>

        {/* MOBILE VIEW */}
        <div className={styles.mobileLayout}>
          <div className={styles.mobileBrand}>
            <div className={styles.logoWrap}>
              <Image src={goldLogo} alt="Razi Perfumes" className={styles.footerLogo} />
            </div>
            {socials}
          </div>
          {accordion('about', t('about'), aboutLinks)}
          {accordion('collections', t('collections'), collectionLinks)}
          {accordion('policies', t('policies'), policyLinks)}
          <div className={styles.mobileNewsletter}>
            <NewsletterForm />
          </div>
        </div>
      </div>

      <div className={styles.bottom}>
        <div className={styles.bottomInner}>
          <p className={styles.copyright}>{t('rights', { year: new Date().getFullYear() })}</p>
          <div className={styles.selectors}>
            <div className={styles.selectWrapper}>
              <Dropdown
                variant="dark"
                className={styles.footerSelect}
                ariaLabel={t('selectCountry')}
                value={country.code}
                onChange={(v) => void setCountry(v as CountryCode)}
                options={COUNTRIES.map((c) => ({
                  value: c.code,
                  label: `${c.flag} ${locale === 'ar' ? `${c.nameAr} (${c.symbolAr})` : `${c.nameEn.toUpperCase()} (${c.currency === 'KWD' ? 'KD' : c.currency})`}`,
                  text: locale === 'ar' ? c.nameAr : c.nameEn,
                }))}
              />
            </div>
            <div className={styles.selectWrapper}>
              <Dropdown
                variant="dark"
                className={styles.footerSelect}
                ariaLabel={t('selectLanguage')}
                value={locale}
                onChange={(v) => switchLocale(v as 'en' | 'ar')}
                options={[
                  { value: 'en', label: t('english') },
                  { value: 'ar', label: t('arabic') },
                ]}
              />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
