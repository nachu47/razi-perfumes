'use client';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import styles from './ProductCarousel.module.css';
import ProductCard from './ProductCard';
import type { ProductCardDTO } from '@/lib/catalog';

const AUTO_MS = 4000; // time between automatic steps
const RESUME_MS = 6000; // pause after the visitor interacts

export default function ProductCarousel({ title, products, viewAllHref }: { title: string; products: ProductCardDTO[]; viewAllHref?: string }) {
  const t = useTranslations('home');
  const tc = useTranslations('common');
  const scrollRef = useRef<HTMLDivElement>(null);
  const hovering = useRef(false);
  const pausedUntil = useRef(0);

  /** One card + gap, so each step lands exactly on the next card. */
  const step = () => {
    const el = scrollRef.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return 340;
    const gap = parseFloat(getComputedStyle(el).columnGap || getComputedStyle(el).gap) || 0;
    return card.offsetWidth + gap;
  };

  // scrollBy is physical (negative = visually left) in both LTR and RTL, so the arrows need no mirroring
  const scroll = (direction: 'left' | 'right') => {
    pausedUntil.current = Date.now() + RESUME_MS;
    scrollRef.current?.scrollBy({ left: direction === 'left' ? -step() : step(), behavior: 'smooth' });
  };

  /** Advance one card in reading direction; jump back to the start after the last one. */
  const advance = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    const atEnd = Math.abs(el.scrollLeft) + el.clientWidth >= el.scrollWidth - 4;
    if (atEnd) el.scrollTo({ left: 0, behavior: 'smooth' });
    else el.scrollBy({ left: rtl ? -step() : step(), behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      const el = scrollRef.current;
      if (!el || hovering.current || document.hidden || Date.now() < pausedUntil.current) return;
      if (el.scrollWidth <= el.clientWidth + 4) return; // everything already visible
      if (el.contains(document.activeElement)) return; // keyboard user is inside
      advance();
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [advance]);

  if (!products.length) return null;

  return (
    <section className={styles.carouselSection}>
      <div className={styles.header}>
        <div className={styles.headLeft}>
          <h2 className={styles.title}>{title}</h2>
          <div className={styles.controls}>
            <button className={styles.scrollBtn} onClick={() => scroll('left')} aria-label={t('scrollLeft')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
            </button>
            <button className={styles.scrollBtn} onClick={() => scroll('right')} aria-label={t('scrollRight')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <line x1="5" y1="12" x2="19" y2="12"></line>
                <polyline points="12 5 19 12 12 19"></polyline>
              </svg>
            </button>
          </div>
        </div>
        {viewAllHref && (
          <Link href={viewAllHref} className={styles.viewAll}>
            {tc('viewAll')}
          </Link>
        )}
      </div>

      <div
        className={styles.track}
        ref={scrollRef}
        onMouseEnter={() => (hovering.current = true)}
        onMouseLeave={() => (hovering.current = false)}
        onTouchStart={() => (pausedUntil.current = Date.now() + RESUME_MS)}
        onWheel={() => (pausedUntil.current = Date.now() + RESUME_MS)}
      >
        {products.map((p) => (
          <ProductCard key={p.id} product={p} styles={styles} />
        ))}
      </div>
    </section>
  );
}
