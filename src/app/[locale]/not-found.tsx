import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import s from '@/styles/page.module.css';

export default async function NotFound() {
  const [t, locale] = await Promise.all([getTranslations('notFound'), getLocale()]);
  return (
    <div className={`${s.container} ${s.narrow} ${s.center}`} style={{ paddingTop: 200 }}>
      <p aria-hidden="true" style={{ fontFamily: 'var(--font-heading)', fontSize: 80, color: 'var(--gold)', letterSpacing: '0.2em', lineHeight: 1 }}>
        404
      </p>
      <h1 className={s.title} style={{ marginTop: 20 }}>
        {t('title')}
      </h1>
      <p className={s.subtitle}>{t('text')}</p>
      <form action={locale === 'en' ? '/search' : `/${locale}/search`} method="get" role="search" style={{ display: 'flex', gap: 8, maxWidth: 420, margin: '0 auto 28px' }}>
        <label htmlFor="nf-search" className="visually-hidden">
          {t('searchLabel')}
        </label>
        <input id="nf-search" name="q" type="search" className={s.input} placeholder={t('searchPlaceholder')} />
      </form>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
        <Link href="/shop" className={s.btn}>
          {t('shop')}
        </Link>
        <Link href="/" className={s.btnOutline}>
          {t('cta')}
        </Link>
      </div>
    </div>
  );
}
