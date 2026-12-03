'use client';
import { useEffect, useState, useTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import styles from './ProductListing.module.css';
import { useStore } from './providers/StoreProvider';
import { pick } from '@/lib/site';
import Dropdown from './Dropdown';

const NOTES = ['spicy', 'woody', 'sweet', 'fruity', 'floral', 'musky', 'oud'] as const;
// Size filter per the brief: inspired versions come in 50ml / 100ml; Signature bottles are 200ml.
const SIZES = [
  { value: '50', key: 'size50' },
  { value: '100', key: 'size100' },
  { value: '200', key: 'sizeSignature' },
] as const;

// Filters are kept in the URL so results are shareable, crawlable and server-rendered.
export default function FilterBar({
  collections,
  showCollection,
}: {
  collections?: { slug: string; nameEn: string; nameAr: string }[];
  showCollection?: boolean;
}) {
  const t = useTranslations('filters');
  const { country, locale } = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [min, setMin] = useState(params.get('min') ?? '');
  const [max, setMax] = useState(params.get('max') ?? '');

  useEffect(() => {
    setMin(params.get('min') ?? '');
    setMax(params.get('max') ?? '');
  }, [params]);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === null || v === '' || v === 'all') next.delete(k);
      else next.set(k, v);
    }
    next.delete('page'); // any filter change goes back to page 1
    const qs = next.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const get = (k: string) => params.get(k) ?? 'all';
  const active = ['gender', 'size', 'note', 'min', 'max', 'collection', 'sort', 'featured'].some((k) => params.has(k));
  const activeCount = ['gender', 'size', 'note', 'collection', 'sort', 'featured'].filter((k) => params.has(k)).length + (params.has('min') || params.has('max') ? 1 : 0);
  // Phones: filters fold away behind one button so products are visible right away
  const [open, setOpen] = useState(false);

  return (
    <>
    <button type="button" className={styles.filterToggle} onClick={() => setOpen(!open)} aria-expanded={open}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M4 6h16M7 12h10M10 18h4" />
      </svg>
      {open ? t('hide') : t('toggle')}
      {activeCount > 0 && <span className={styles.filterCount}>{activeCount}</span>}
    </button>
    <div className={`${styles.filterBar} ${open ? styles.filterBarOpen : ''}`} style={{ opacity: pending ? 0.6 : 1, transition: 'opacity .2s' }}>
      {showCollection && collections && (
        <div className={styles.filterGroup}>
          <label className={styles.filterLabel} htmlFor="f-collection">
            {t('collection')}
          </label>
          <Dropdown
            id="f-collection"
            value={get('collection')}
            onChange={(v) => update({ collection: v })}
            className={styles.filterDropdown}
            options={[{ value: 'all', label: t('allCollections') }, ...collections.map((c) => ({ value: c.slug, label: pick(locale, c.nameEn, c.nameAr).toUpperCase() }))]}
          />
        </div>
      )}

      <div className={styles.filterGroup}>
        <label className={styles.filterLabel} htmlFor="f-gender">
          {t('gender')}
        </label>
        <Dropdown
          id="f-gender"
          value={get('gender')}
          onChange={(v) => update({ gender: v })}
          className={styles.filterDropdown}
          options={[
            { value: 'all', label: t('allGenders') },
            { value: 'male', label: t('male') },
            { value: 'female', label: t('female') },
            { value: 'unisex', label: t('unisex') },
          ]}
        />
      </div>

      <div className={styles.filterGroup}>
        <label className={styles.filterLabel} htmlFor="f-size">
          {t('volume')}
        </label>
        <Dropdown
          id="f-size"
          value={get('size')}
          onChange={(v) => update({ size: v })}
          className={styles.filterDropdown}
          options={[{ value: 'all', label: t('allSizes') }, ...SIZES.map((s) => ({ value: s.value, label: t(s.key) }))]}
        />
      </div>

      <div className={styles.filterGroup}>
        <label className={styles.filterLabel} htmlFor="f-note">
          {t('scent')}
        </label>
        <Dropdown
          id="f-note"
          value={get('note')}
          onChange={(v) => update({ note: v })}
          className={styles.filterDropdown}
          options={[{ value: 'all', label: t('allScents') }, ...NOTES.map((n) => ({ value: n, label: t(`notes.${n}`) }))]}
        />
      </div>

      <form
        className={styles.filterGroup}
        onSubmit={(e) => {
          e.preventDefault();
          update({ min, max });
        }}
      >
        <span className={styles.filterLabel}>{t('price', { currency: country.currency })}</span>
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            type="number"
            min={0}
            inputMode="decimal"
            placeholder={t('min')}
            value={min}
            onChange={(e) => setMin(e.target.value)}
            onBlur={() => min !== (params.get('min') ?? '') && update({ min })}
            className={styles.filterSelect}
            style={{ width: 90, backgroundImage: 'none', padding: '10px 12px' }}
            aria-label={t('min')}
          />
          <input
            type="number"
            min={0}
            inputMode="decimal"
            placeholder={t('max')}
            value={max}
            onChange={(e) => setMax(e.target.value)}
            onBlur={() => max !== (params.get('max') ?? '') && update({ max })}
            className={styles.filterSelect}
            style={{ width: 90, backgroundImage: 'none', padding: '10px 12px' }}
            aria-label={t('max')}
          />
        </div>
      </form>

      <div className={styles.filterGroup}>
        <label className={styles.filterLabel} htmlFor="f-sort">
          {t('sort')}
        </label>
        <Dropdown
          id="f-sort"
          value={params.get('sort') ?? 'newest'}
          onChange={(v) => update({ sort: v === 'newest' ? null : v })}
          className={styles.filterDropdown}
          options={[
            { value: 'newest', label: t('newest') },
            { value: 'price-asc', label: t('priceAsc') },
            { value: 'price-desc', label: t('priceDesc') },
            { value: 'best-selling', label: t('bestSelling') },
          ]}
        />
      </div>

      {active && (
        <button
          onClick={() => {
            const q = params.get('q');
            startTransition(() => router.push(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname, { scroll: false }));
          }}
          className={styles.clearBtn}
        >
          {t('reset')}
        </button>
      )}
    </div>
    </>
  );
}
