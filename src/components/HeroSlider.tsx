'use client';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { getImageProps } from 'next/image';
import { Link } from '@/i18n/navigation';
import styles from './HeroSlider.module.css';
import type { HeroSlideDTO } from '@/lib/catalog';
import { pick } from '@/lib/site';

// Hosts allowed in next.config images.remotePatterns; anything else (a pasted URL) is shown as-is.
const OPTIMISABLE = /^(\/(?!\/)|https:\/\/(kw\.gissah\.com|res\.cloudinary\.com|[a-z0-9-]+\.public\.blob\.vercel-storage\.com|lh3\.googleusercontent\.com)\/)/i;

/**
 * Optimised, responsive slide image (next/image), with the mobile crop served below 768 px.
 * The first slide is fetched with high priority because it is the page's largest paint.
 */
function SlideImage({ slide, first, alt }: { slide: HeroSlideDTO; first: boolean; alt: string }) {
  const common = { alt, fill: true, sizes: '100vw', quality: 75 } as const;
  const props = (src: string) => getImageProps({ ...common, src, unoptimized: !OPTIMISABLE.test(src) }).props;
  const { srcSet: desktopSet, ...img } = props(slide.imageDesktop);
  const mobileSet = slide.imageMobile ? props(slide.imageMobile).srcSet ?? slide.imageMobile : null;
  return (
    <picture>
      {mobileSet && <source media="(max-width: 768px)" srcSet={mobileSet} sizes="100vw" />}
      {desktopSet && <source srcSet={desktopSet} sizes="100vw" />}
      {/* eslint-disable-next-line jsx-a11y/alt-text */}
      <img {...img} className={styles.slideImg} loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : 'auto'} />
    </picture>
  );
}

export default function HeroSlider({ slides }: { slides: HeroSlideDTO[] }) {
  const t = useTranslations();
  const locale = useLocale();
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const goTo = (idx: number) => {
    if (animating || idx === current) return;
    setAnimating(true);
    setTimeout(() => {
      setCurrent(idx);
      setAnimating(false);
    }, 500);
  };

  useEffect(() => {
    if (slides.length < 2) return;
    intervalRef.current = setInterval(() => {
      setAnimating(true);
      setTimeout(() => {
        setCurrent((prev) => (prev + 1) % slides.length);
        setAnimating(false);
      }, 500);
    }, 6000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [slides.length]);

  if (!slides.length) return null;
  const slide = slides[current] ?? slides[0];
  const tagline = pick(locale, slide.taglineEn, slide.taglineAr);

  return (
    <section className={styles.hero}>
      {slides.map((s, idx) => (
        <div
          key={s.id}
          className={`${styles.slideBg} ${idx === current ? styles.active : ''} ${animating && idx === current ? styles.animating : ''}`}
        >
          <SlideImage slide={s} first={idx === 0} alt={pick(locale, s.titleEn, s.titleAr) || t('home.heroFallbackTitle')} />
          <div className={styles.overlay} />
        </div>
      ))}

      <div className={`${styles.contentWrapper} ${animating ? styles.contentOut : styles.contentIn}`}>
        <div className={styles.textBlock}>
          {tagline && <span className={styles.subtitle}>{locale === 'ar' ? tagline : tagline.toUpperCase()}</span>}
          {slide.titleAr && (
            <h2 className={styles.titleAr} lang="ar" dir="rtl">
              {slide.titleAr}
            </h2>
          )}
          {slide.titleEn ? (
            <h1 className={styles.titleEn}>{slide.titleEn}</h1>
          ) : (
            // The page always needs one H1 (SEO and screen readers), even when the slide has no title.
            <h1 className="visually-hidden">{t('home.heroFallbackTitle')}</h1>
          )}
          <div className={styles.ctaWrapper}>
            <Link href={slide.link || '/shop'} className={styles.cta}>
              {t('common.discover')}
            </Link>
          </div>
        </div>
      </div>

      <div className={styles.dots}>
        {slides.map((s, i) => (
          <button
            key={s.id}
            className={`${styles.dot} ${i === current ? styles.dotActive : ''}`}
            onClick={() => goTo(i)}
            aria-label={t('home.slide', { n: i + 1 })}
          />
        ))}
      </div>
    </section>
  );
}
