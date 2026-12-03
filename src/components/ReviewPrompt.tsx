'use client';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import styles from './ReviewPrompt.module.css';
import { useStore } from './providers/StoreProvider';
import { api } from '@/lib/client-api';
import { pick } from '@/lib/site';
import type { ReviewablePurchase } from '@/lib/reviews';

/** Five clickable stars (keyboard and screen-reader friendly). */
export function StarPicker({ value, onChange, size = 26, label }: { value: number; onChange: (n: number) => void; size?: number; label: string }) {
  const [hover, setHover] = useState(0);
  return (
    <div className={styles.stars} role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === value}
          aria-label={`${n}`}
          className={n <= (hover || value) ? styles.starOn : styles.star}
          style={{ fontSize: size }}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function ReviewRow({ item, onSaved }: { item: ReviewablePurchase; onSaved: (r: NonNullable<ReviewablePurchase['review']>) => void }) {
  const t = useTranslations();
  const { toast, locale } = useStore();
  const [editing, setEditing] = useState(!item.review);
  const [rating, setRating] = useState(item.review?.rating ?? 5);
  const [comment, setComment] = useState(item.review?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const name = pick(locale, item.name, item.nameAr);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/api/products/${item.slug}/reviews`, { body: { rating, comment } });
      onSaved({ rating, comment, isApproved: false });
      setEditing(false);
      toast(t('review.thanks'));
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.genericError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.row}>
      <Link href={`/product/${item.slug}`} className={styles.thumb}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.image && <img src={item.image} alt="" />}
      </Link>
      <div className={styles.body}>
        <Link href={`/product/${item.slug}`} className={styles.name}>
          {name}
        </Link>
        {!editing && item.review ? (
          <>
            <div className={styles.existing}>
              <span className={styles.readStars} aria-label={`${item.review.rating}/5`}>
                {'★'.repeat(item.review.rating)}
                <span>{'★'.repeat(5 - item.review.rating)}</span>
              </span>
              <span className={item.review.isApproved ? styles.chipGreen : styles.chipGold}>{item.review.isApproved ? t('review.published') : t('review.awaiting')}</span>
              <button type="button" className={styles.linkBtn} onClick={() => setEditing(true)}>
                {t('review.edit')}
              </button>
            </div>
            <p className={styles.comment}>“{item.review.comment}”</p>
          </>
        ) : (
          <form onSubmit={submit} className={styles.form}>
            <StarPicker value={rating} onChange={setRating} label={t('review.yourRating')} />
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('review.placeholder')} required minLength={3} maxLength={2000} rows={3} />
            <div className={styles.actions}>
              <button type="submit" className={styles.submit} disabled={busy || comment.trim().length < 3}>
                {busy ? t('common.saving') : item.review ? t('review.update') : t('review.submit')}
              </button>
              {item.review && (
                <button type="button" className={styles.linkBtn} onClick={() => setEditing(false)}>
                  {t('review.cancel')}
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * "Rate your purchase" card listing received products with an inline star + comment form.
 * `onlyPending` hides products the customer already reviewed (used on the dashboard).
 */
export default function ReviewPrompt({
  items,
  title,
  subtitle,
  onlyPending = false,
  limit,
  id,
}: {
  items: ReviewablePurchase[];
  title?: string;
  subtitle?: string;
  onlyPending?: boolean;
  limit?: number;
  id?: string;
}) {
  const t = useTranslations();
  const [list, setList] = useState(items);
  const [doneIds, setDoneIds] = useState<string[]>([]);
  // Keep just-reviewed items visible (showing "Awaiting approval") until the page reloads.
  const shown = (onlyPending ? list.filter((i) => !i.review || doneIds.includes(i.productId)) : list).slice(0, limit);
  if (shown.length === 0) return onlyPending ? null : <p className={styles.muted}>{t('review.allDone')}</p>;
  return (
    <section className={styles.card} id={id}>
      <div className={styles.head}>
        <span className={styles.headIcon} aria-hidden="true">★</span>
        <div>
          <h2 className={styles.title}>{title ?? t('review.title')}</h2>
          <p className={styles.muted}>{subtitle ?? t('review.subtitle')}</p>
        </div>
      </div>
      <div className={styles.list}>
        {shown.map((item) => (
          <ReviewRow
            key={item.productId}
            item={item}
            onSaved={(review) => {
              setList((l) => l.map((x) => (x.productId === item.productId ? { ...x, review } : x)));
              setDoneIds((d) => [...d, item.productId]);
            }}
          />
        ))}
      </div>
    </section>
  );
}
