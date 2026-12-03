import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import styles from './CategorySection.module.css';
import CategoryCarousel from './CategoryCarousel';
import type { CollectionDTO } from '@/lib/catalog';
import { pick } from '@/lib/site';

export interface Highlight {
  key: 'bestSellers' | 'newArrivals';
  href: string;
  image: string | null;
}

export default async function CategorySection({ collections, highlights = [] }: { collections: CollectionDTO[]; highlights?: Highlight[] }) {
  const t = await getTranslations();
  const locale = await getLocale();
  return (
    <section className={styles.section}>
      {/* Brand Poem */}
      <div className={styles.brandIntro}>
        {locale === 'ar' ? (
          <p className={styles.introText}>
            <em>عطر</em> يوقظ <em>الذاكرة</em> ويبقى كـ<em>الهمس</em>،
            <br />
            يحملك عبر <em>الزمن</em>، حيث لا تُنسى <em>المشاعر</em> أبداً.
          </p>
        ) : (
          <p className={styles.introText}>
            A <em>fragrance</em> that awakens <em>memory</em> and lingers like a <em>whisper</em>,
            <br />
            carrying you through <em>time</em>, where emotions are never <em>forgotten</em>.
          </p>
        )}
      </div>

      <h2 className={styles.sectionTitle}>{t('home.shopByCollection')}</h2>

      <CategoryCarousel>
        {collections.map((c, i) => {
          const name = pick(locale, c.nameEn, c.nameAr);
          // Mobile carousel fills column by column; this order makes each 2×2 page read row by row
          const page = Math.floor(i / 4);
          const pos = i % 4;
          const mobileOrder = page * 4 + (pos % 2) * 2 + Math.floor(pos / 2);
          return (
            <Link key={c.id} href={`/collection/${c.slug}`} className={styles.card} style={{ ['--m-order' as string]: mobileOrder }}>
              <div className={styles.imageWrap}>
                {c.image && <Image src={c.image} alt={name} width={800} height={800} sizes="(max-width: 768px) 50vw, 25vw" className={styles.image} />}
                <div className={styles.overlay} />
              </div>
              <div className={styles.content}>
                <h3 className={styles.name}>{name}</h3>
                <span className={styles.explore}>{t('common.discover')}</span>
              </div>
            </Link>
          );
        })}
      </CategoryCarousel>

      {highlights.length > 0 && (
        // Same card design as the collections above (Best Sellers / New Arrivals)
        <div className={styles.highlightGrid}>
          {highlights.map((h) => (
            <Link key={h.key} href={h.href} className={styles.card}>
              <div className={styles.imageWrap}>
                {h.image && <Image src={h.image} alt={t(`home.${h.key}`)} width={800} height={800} sizes="(max-width: 768px) 50vw, 25vw" className={styles.image} />}
                <div className={styles.overlay} />
              </div>
              <div className={styles.content}>
                <h3 className={styles.name}>{t(`home.${h.key}`)}</h3>
                <span className={styles.explore}>{t('common.discover')}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
