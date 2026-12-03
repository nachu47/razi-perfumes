'use client';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { useStore } from './providers/StoreProvider';
import c from './ProductCard.module.css';
import { pick } from '@/lib/site';
import type { ProductCardDTO } from '@/lib/catalog';

type Styles = Record<string, string>;

/** Price text for a card: single price, or "min - max" for multi-size products (as in the original design). */
export function usePriceRange() {
  const { price } = useStore();
  return (p: ProductCardDTO) => {
    const prices = p.variants.map((v) => v.priceKWD);
    if (!prices.length) return price(p.priceFromKWD);
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    return min === max ? price(min) : `${price(min)} - ${price(max)}`;
  };
}

/** Default variant for card-level Add to Cart / Buy Now: first one in stock. */
export function defaultVariant(p: ProductCardDTO) {
  return p.variants.find((v) => v.stock > 0) ?? p.variants[0] ?? null;
}

export default function ProductCard({
  product: p,
  styles,
  priority = false,
  primaryAction,
}: {
  product: ProductCardDTO;
  styles: Styles;
  priority?: boolean;
  /** Replaces the card's Add to cart (e.g. wishlist "Move to basket"). */
  primaryAction?: { label: string; onClick: () => void };
}) {
  const t = useTranslations('common');
  const { locale, addToCart, buyNow, isWishlisted, toggleWishlist, price } = useStore();
  const router = useRouter();
  const priceRange = usePriceRange();
  const name = pick(locale, p.nameEn, p.nameAr);
  const variant = defaultVariant(p);
  const soldOut = !variant || variant.stock <= 0;
  const wished = isWishlisted(p.id);
  const href = `/product/${p.slug}`;

  // Multi-size products open the product page so the customer can pick a size
  const onAdd = () => (p.variants.length > 1 ? router.push(href) : variant && addToCart(variant.id, 1));
  const onBuy = () => (p.variants.length > 1 ? router.push(href) : variant && buyNow(variant.id, 1));

  // Sale: biggest saving across sizes that have a higher compare-at price
  const salePct = Math.max(
    0,
    ...p.variants.filter((v) => v.compareAtPriceKWD && v.compareAtPriceKWD > v.priceKWD).map((v) => Math.round((1 - v.priceKWD / v.compareAtPriceKWD!) * 100)),
  );
  const saleVariant = p.variants.find((v) => v.compareAtPriceKWD && v.compareAtPriceKWD > v.priceKWD);
  const thumb = p.images[1] ?? null;

  return (
    <div className={`${styles.card} ${c.card}`}>
      <div className={c.media}>
        <Link href={href} aria-label={name} className={c.mediaLink}>
          {p.image && (
            <Image
              src={p.image}
              alt={name}
              width={600}
              height={600}
              sizes="(max-width: 480px) 50vw, (max-width: 768px) 45vw, 25vw"
              className={c.image}
              priority={priority}
            />
          )}
          {thumb && (
            <span className={c.thumb} aria-hidden="true">
              <Image src={thumb} alt="" width={120} height={120} sizes="64px" />
            </span>
          )}
        </Link>

        <div className={c.badges}>
          {salePct > 0 && <span className={c.badgeSale}>{t('saleOff', { pct: salePct })}</span>}
          {p.isNew && <span className={c.badgeNew}>{t('newBadge')}</span>}
          {soldOut && <span className={c.badgeOut}>{t('outOfStock')}</span>}
        </div>

        <button
          className={`${c.wish} ${wished ? c.wished : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            void toggleWishlist(p.id);
          }}
          aria-label={wished ? t('removeFromWishlist') : t('addToWishlist')}
          aria-pressed={wished}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill={wished ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.6">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>

        {!soldOut && (
          <button className={c.quickBuy} onClick={onBuy}>
            {t('buyNow')}
          </button>
        )}
      </div>

      <div className={c.body}>
        <Link href={href} className={c.name} title={name}>
          {name}
        </Link>
        {p.reviewCount > 0 ? (
          <div className={c.rating} aria-label={t('ratingLabel', { rating: p.rating, count: p.reviewCount })}>
            <span className={c.stars} style={{ ['--pct' as string]: `${(p.rating / 5) * 100}%` }} aria-hidden="true" />
            <span className={c.ratingCount}>({p.reviewCount})</span>
          </div>
        ) : (
          <div className={c.meta}>{p.variants.map((v) => v.label).join(' · ')}</div>
        )}
        <div className={c.prices}>
          <span className={salePct > 0 ? c.priceSale : c.price}>{priceRange(p)}</span>
          {saleVariant && p.variants.length === 1 && <span className={c.compare}>{price(saleVariant.compareAtPriceKWD!)}</span>}
        </div>
        <button className={c.addBtn} onClick={primaryAction && p.variants.length <= 1 ? primaryAction.onClick : onAdd} disabled={soldOut}>
          {soldOut ? t('outOfStock') : p.variants.length > 1 ? t('chooseSize') : (primaryAction?.label ?? t('addToCart'))}
        </button>
      </div>
    </div>
  );
}
