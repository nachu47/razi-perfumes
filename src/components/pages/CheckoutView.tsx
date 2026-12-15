'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import s from '@/styles/page.module.css';
import ck from './Checkout.module.css';
import { useStore } from '../providers/StoreProvider';
import { api, ClientApiError } from '@/lib/client-api';
import { COUNTRIES, type CountryCode } from '@/lib/countries';
import { pick } from '@/lib/site';
import Dropdown from '../Dropdown';
import type { Quote } from '@/lib/pricing';

type Address = {
  id?: string;
  fullName: string;
  phone: string;
  country: CountryCode;
  city: string;
  area: string;
  block?: string;
  street: string;
  building: string;
  floor?: string;
  apartment?: string;
  notes?: string;
  isDefault?: boolean;
};

const emptyAddress = (country: CountryCode): Address => ({
  fullName: '', phone: '', country, city: '', area: '', block: '', street: '', building: '', floor: '', apartment: '', notes: '',
});

type QuoteResponse = Quote & { paymentMethods: string[] };

export function AddressFields({
  value,
  onChange,
  errors,
  prefix = 'address',
}: {
  value: Address;
  onChange: (a: Address) => void;
  errors: Record<string, string>;
  prefix?: string;
}) {
  const t = useTranslations('checkout');
  const { locale } = useStore();
  const set = (k: keyof Address) => (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value });
  const err = (k: string) => <FieldError message={errors[`${prefix}.${k}`]} />;
  const field = (k: keyof Address, label: string, opts: { required?: boolean; type?: string; autoComplete?: string } = {}) => (
    <div className={s.field}>
      <label className={s.label} htmlFor={`${prefix}-${k}`}>
        {label}
        {opts.required ? ' *' : ''}
      </label>
      <input
        id={`${prefix}-${k}`}
        className={`${s.input} ${errors[`${prefix}.${k}`] ? ck.inputError : ''}`}
        aria-invalid={Boolean(errors[`${prefix}.${k}`])}
        value={(value[k] as string) ?? ''}
        onChange={set(k)}
        required={opts.required}
        type={opts.type ?? 'text'}
        autoComplete={opts.autoComplete}
      />
      {err(k)}
    </div>
  );
  return (
    <div className={s.form}>
      <div className={s.grid2}>
        {field('fullName', t('fullName'), { required: true, autoComplete: 'name' })}
        {field('phone', t('phone'), { required: true, type: 'tel', autoComplete: 'tel' })}
      </div>
      <div className={s.grid2}>
        <div className={s.field}>
          <label className={s.label} htmlFor={`${prefix}-country`}>
            {t('country')} *
          </label>
          <Dropdown
            id={`${prefix}-country`}
            className={s.select}
            value={value.country}
            onChange={(v) => set('country')({ target: { value: v } })}
            options={COUNTRIES.map((c) => ({ value: c.code, label: `${c.flag} ${locale === 'ar' ? c.nameAr : c.nameEn}`, text: locale === 'ar' ? c.nameAr : c.nameEn }))}
          />
        </div>
        {field('city', t('city'), { required: true, autoComplete: 'address-level1' })}
      </div>
      <div className={s.grid2}>
        {field('area', t('area'), { required: true, autoComplete: 'address-level2' })}
        {field('block', t('block'))}
      </div>
      <div className={s.grid2}>
        {field('street', t('street'), { required: true, autoComplete: 'address-line1' })}
        {field('building', t('building'), { required: true })}
      </div>
      <div className={s.grid2}>
        {field('floor', t('floor'))}
        {field('apartment', t('apartment'))}
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor={`${prefix}-notes`}>
          {t('notes')}
        </label>
        <textarea id={`${prefix}-notes`} className={s.textarea} style={{ minHeight: 70 }} value={value.notes ?? ''} onChange={set('notes')} maxLength={500} />
      </div>
    </div>
  );
}

function PencilIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" />
    </svg>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span className={ck.fieldError} role="alert">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 7v6M12 17h.01" />
      </svg>
      {message}
    </span>
  );
}

/** Saved addresses come from the database with null for empty columns; the form wants strings. */
function fromSaved(a: Address, fallbackCountry: CountryCode): Address {
  const clean = Object.fromEntries(Object.entries(a).map(([k, v]) => [k, v ?? ''])) as unknown as Address;
  return { ...emptyAddress(fallbackCountry), ...clean, country: a.country || fallbackCountry };
}

export function errorsFromDetails(err: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (err instanceof ClientApiError && Array.isArray(err.details)) {
    for (const d of err.details as { path: string; message: string }[]) out[d.path] = d.message;
  }
  return out;
}

export default function CheckoutView() {
  const t = useTranslations();
  const params = useSearchParams();
  const { user, country, locale, money, refreshCart, cart, toast } = useStore();
  const buyNowId = params.get('buyNow');
  const buyNow = buyNowId ? { variantId: buyNowId, quantity: Math.min(20, Math.max(1, Number(params.get('qty')) || 1)) } : undefined;

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selected, setSelected] = useState<string>('new');
  const [address, setAddress] = useState<Address>(emptyAddress(country.code));
  const [saveAddress, setSaveAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState<string | undefined>(undefined);
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [showFix, setShowFix] = useState(false);
  const [editingSaved, setEditingSaved] = useState(false);

  // Prefill contact + saved addresses for signed-in customers
  useEffect(() => {
    if (!user) return;
    api<{ email: string; phone: string | null; name: string | null }>('/api/account/profile')
      .then((p) => {
        setEmail((e) => e || p.email);
        setPhone((ph) => ph || p.phone || '');
        setAddress((a) => (a.fullName ? a : { ...a, fullName: p.name ?? '', phone: p.phone ?? '' }));
      })
      .catch(() => {});
    api<Address[]>('/api/account/addresses')
      .then((list) => {
        setAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def?.id) {
          setSelected(def.id);
          setAddress(fromSaved(def, country.code));
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Re-price whenever the delivery country, coupon or basket changes
  const loadQuote = useCallback(async () => {
    try {
      const q = await api<QuoteResponse>('/api/checkout/quote', {
        body: { country: address.country, couponCode: couponCode ?? '', buyNow },
      });
      setQuote(q);
      if (!q.paymentMethods.includes(paymentMethod)) setPaymentMethod('COD');
    } catch (e) {
      setFormError(e instanceof Error ? e.message : t('common.genericError'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address.country, couponCode, buyNowId, params.get('qty'), cart?.count, cart?.coupon?.code]);

  useEffect(() => {
    void loadQuote();
  }, [loadQuote]);

  const chooseAddress = (id: string) => {
    setSelected(id);
    setEditingSaved(false);
    const a = addresses.find((x) => x.id === id);
    setAddress(a ? fromSaved(a, country.code) : { ...emptyAddress(address.country), fullName: address.fullName, phone: address.phone });
  };

  const applyCoupon = (e: FormEvent) => {
    e.preventDefault();
    setCouponCode(couponInput.trim().toUpperCase());
  };

  // Clear a field's error as soon as the customer edits it.
  const clearError = (...keys: string[]) =>
    setErrors((prev) => {
      if (!keys.some((k) => prev[k])) return prev;
      const next = { ...prev };
      for (const k of keys) delete next[k];
      return next;
    });
  const updateAddress = (a: Address) => {
    clearError(...(Object.keys(a) as (keyof Address)[]).filter((k) => a[k] !== address[k]).map((k) => `address.${k}`));
    setAddress(a);
  };

  /** Friendly client-side checks (replaces the browser's plain "Please fill out this field" bubbles). */
  const validate = () => {
    const e: Record<string, string> = {};
    const required = t('checkout.required');
    const digits = (v: string) => v.replace(/\D/g, '').length;
    if (!email.trim()) e.email = required;
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) e.email = t('checkout.invalidEmail');
    if (!phone.trim()) e.phone = required;
    else if (digits(phone) < 7) e.phone = t('checkout.invalidPhone');
    for (const k of ['fullName', 'phone', 'city', 'area', 'street', 'building'] as const) {
      const v = String(address[k] ?? '').trim();
      if (!v) e[`address.${k}`] = required;
      else if (k === 'phone' && digits(v) < 7) e[`address.${k}`] = t('checkout.invalidPhone');
    }
    return e;
  };

  const fieldId = (key: string) => (key === 'email' ? 'co-email' : key === 'phone' ? 'co-phone' : `address-${key.replace('address.', '')}`);

  const placeOrder = async (e: FormEvent) => {
    e.preventDefault();
    const found = validate();
    const keys = Object.keys(found);
    if (keys.length) {
      setErrors(found);
      setFormError('');
      setShowFix(true);
      if (selected !== 'new' && keys.some((k) => k.startsWith('address.'))) setEditingSaved(true);
      toast(t('checkout.fixFields', { count: keys.length }), 'error');
      // Wait for the fields to render, then bring the first problem into view.
      setTimeout(() => {
        const el = document.getElementById(fieldId(keys[0]!));
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el?.focus({ preventScroll: true });
      }, 60);
      return;
    }
    setShowFix(false);
    setErrors({});
    setFormError('');
    setPlacing(true);
    try {
      const addr = {
        fullName: address.fullName,
        phone: address.phone,
        country: address.country,
        city: address.city,
        area: address.area,
        block: address.block || undefined,
        street: address.street,
        building: address.building,
        floor: address.floor || undefined,
        apartment: address.apartment || undefined,
        notes: address.notes || undefined,
      };
      const res = await api<{ redirectUrl: string }>('/api/checkout', {
        body: {
          email,
          phone: phone || address.phone,
          address: addr,
          saveAddress: Boolean(user) && selected === 'new' && saveAddress,
          paymentMethod,
          couponCode: couponCode ?? (buyNow ? '' : (cart?.coupon?.valid ? cart.coupon.code : '')),
          locale,
          buyNow,
        },
      });
      if (!buyNow) void refreshCart();
      window.location.assign(res.redirectUrl);
    } catch (err) {
      const fieldErrors = errorsFromDetails(err);
      const keys = Object.keys(fieldErrors);
      setErrors(fieldErrors);
      setPlacing(false);
      if (keys.length) {
        // Field problems: highlight them (opening a saved address for editing if needed)
        // instead of showing the server's generic message.
        setFormError('');
        setShowFix(true);
        if (selected !== 'new' && keys.some((k) => k.startsWith('address.'))) setEditingSaved(true);
        toast(t('checkout.fixFields', { count: keys.length }), 'error');
        setTimeout(() => {
          const el = document.getElementById(fieldId(keys[0]!));
          (el ?? document.querySelector('form'))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el?.focus({ preventScroll: true });
        }, 60);
      } else {
        setFormError(err instanceof Error ? err.message : t('common.genericError'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const items = quote?.items ?? [];
  const isEmpty = quote !== null && items.length === 0;
  const payLabel = quote ? money(quote.total, quote.currency) : '';

  return (
    <div className={s.container}>
      <nav className={s.breadcrumbs}>
        <Link href="/">{t('common.home')}</Link>
        <span className={s.separator}>/</span>
        <Link href="/cart">{t('cart.title')}</Link>
        <span className={s.separator}>/</span>
        <span className={s.current}>{t('checkout.title')}</span>
      </nav>
      <header className={s.pageHeader}>
        <h1 className={s.title}>{t('checkout.title')}</h1>
        {buyNow && <p className={s.muted}>{t('checkout.buyNowNote')}</p>}
      </header>

      {quote === null ? (
        <div className="spinner" />
      ) : isEmpty ? (
        <div className={s.center}>
          <p className={s.empty}>{t('checkout.empty')}</p>
          <Link href="/shop" className={s.btn}>
            {t('common.continueShopping')}
          </Link>
        </div>
      ) : (
        <form onSubmit={placeOrder} className={s.twoCol} noValidate>
          <div className={s.form} style={{ gap: 36 }}>
            {showFix && Object.keys(errors).length > 0 && (
              <div className={ck.notice} role="alert">
                <span className={ck.noticeIcon} aria-hidden="true">!</span>
                <div>
                  <strong>{t('checkout.fixTitle')}</strong>
                  <p>{t('checkout.fixFields', { count: Object.keys(errors).length })}</p>
                </div>
              </div>
            )}
            {formError && (
              <div className={`${ck.notice} ${ck.noticeError}`} role="alert">
                <span className={ck.noticeIcon} aria-hidden="true">!</span>
                <div>
                  <p>{formError}</p>
                </div>
              </div>
            )}

            <section className={ck.section}>
              <h2 className={ck.sectionTitle}>
                <span className={ck.step}>1</span>
                {t('checkout.contact')}
              </h2>
              {!user && (
                <p className={s.muted} style={{ marginBottom: 14 }}>
                  {t('checkout.guestNote')}{' '}
                  <Link href={`/account/login?callbackUrl=${encodeURIComponent('/checkout' + (buyNow ? `?buyNow=${buyNow.variantId}&qty=${buyNow.quantity}` : ''))}`} className={s.linkBtn}>
                    {t('checkout.signInPrompt')}
                  </Link>
                </p>
              )}
              <div className={s.grid2}>
                <div className={s.field}>
                  <label className={s.label} htmlFor="co-email">
                    {t('checkout.email')} *
                  </label>
                  <input
                    id="co-email"
                    type="email"
                    required
                    aria-invalid={Boolean(errors.email)}
                    className={`${s.input} ${errors.email ? ck.inputError : ''}`}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError('email');
                    }}
                    autoComplete="email"
                  />
                  <FieldError message={errors.email} />
                </div>
                <div className={s.field}>
                  <label className={s.label} htmlFor="co-phone">
                    {t('checkout.phone')} *
                  </label>
                  <input
                    id="co-phone"
                    type="tel"
                    required
                    aria-invalid={Boolean(errors.phone)}
                    className={`${s.input} ${errors.phone ? ck.inputError : ''}`}
                    value={phone}
                    onChange={(e) => {
                      const next = e.target.value;
                      // Fill the shipping phone too, unless the customer typed a different one there
                      setAddress((a) => (!a.phone || a.phone === phone ? { ...a, phone: next } : a));
                      setPhone(next);
                      clearError('phone');
                    }}
                    autoComplete="tel"
                    placeholder={country.phonePrefix}
                  />
                  <FieldError message={errors.phone} />
                </div>
              </div>
            </section>

            <section className={ck.section}>
              <h2 className={ck.sectionTitle}>
                <span className={ck.step}>2</span>
                {t('checkout.shippingAddress')}
              </h2>
              {addresses.length > 0 && (
                <div className={s.options} style={{ marginBottom: 20 }}>
                  {addresses.map((a) => (
                    <label key={a.id} className={`${s.option} ${selected === a.id ? s.optionActive : ''}`}>
                      <input type="radio" name="addr" checked={selected === a.id} onChange={() => chooseAddress(a.id!)} />
                      <span style={{ flex: 1 }}>
                        <span className={s.optionTitle}>{a.fullName}</span>
                        <span className={s.optionHint} style={{ display: 'block' }}>
                          {[a.area, a.block && `Block ${a.block}`, a.street, a.building, a.city, a.country].filter(Boolean).join(', ')}
                        </span>
                      </span>
                      <button
                        type="button"
                        className={ck.editBtn}
                        onClick={(ev) => {
                          ev.preventDefault();
                          if (selected !== a.id) chooseAddress(a.id!);
                          setEditingSaved(true);
                        }}
                      >
                        <PencilIcon />
                        {t('checkout.editAddress')}
                      </button>
                    </label>
                  ))}
                  <label className={`${s.option} ${selected === 'new' ? s.optionActive : ''}`}>
                    <input type="radio" name="addr" checked={selected === 'new'} onChange={() => chooseAddress('new')} />
                    <span className={s.optionTitle}>{t('checkout.newAddress')}</span>
                  </label>
                </div>
              )}
              {(selected === 'new' || addresses.length === 0 || editingSaved) && (
                <>
                  {editingSaved && selected !== 'new' && (
                    <div className={ck.editingBar}>
                      <span>{t('checkout.editingNote')}</span>
                      <button type="button" className={ck.editBtn} onClick={() => setEditingSaved(false)}>
                        {t('checkout.doneEditing')}
                      </button>
                    </div>
                  )}
                  <AddressFields value={address} onChange={updateAddress} errors={errors} />
                  {user && selected === 'new' && (
                    <label className={s.checkbox} style={{ marginTop: 14 }}>
                      <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} />
                      {t('checkout.saveAddress')}
                    </label>
                  )}
                </>
              )}
              {!quote.shipping.available && <p className={s.alertError} style={{ marginTop: 14 }}>{t('checkout.noShipping')}</p>}
            </section>

            <section className={ck.section}>
              <h2 className={ck.sectionTitle}>
                <span className={ck.step}>3</span>
                {t('checkout.payment')}
              </h2>
              <div className={s.options}>
                {quote.paymentMethods.map((m) => (
                  <label key={m} className={`${s.option} ${paymentMethod === m ? s.optionActive : ''}`}>
                    <input type="radio" name="payment" value={m} checked={paymentMethod === m} onChange={() => setPaymentMethod(m)} />
                    <span>
                      <span className={s.optionTitle}>{t(`checkout.methods.${m}`)}</span>
                      <span className={s.optionHint} style={{ display: 'block' }}>
                        {t(`checkout.methodHints.${m}`)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              <p className={s.muted} style={{ marginTop: 12 }}>
                {t('checkout.chargedIn', { currency: quote.currency })}
              </p>
            </section>
          </div>

          <aside className={`${s.card} ${s.sticky}`}>
            <div className={ck.summaryHead}>
              <h2 className={s.sectionTitle} style={{ margin: 0 }}>{t('cart.summary')}</h2>
              <Link href={buyNow && items[0] ? `/product/${items[0].slug}` : '/cart'} className={ck.editBtn}>
                <PencilIcon />
                {t('checkout.editOrder')}
              </Link>
            </div>
            <div className={s.lines} style={{ marginBottom: 16 }}>
              {items.map((i) => (
                <div key={i.variantId} className={`${s.line} ${s.lineSmall}`}>
                  <div className={s.thumb} style={{ overflow: 'visible' }}>
                    {i.image && <Image src={i.image} alt="" width={64} height={80} />}
                    <span className={s.qtyBadge}>{i.quantity}</span>
                  </div>
                  <div>
                    <div className={s.lineName} style={{ fontSize: 11 }}>
                      {pick(locale, i.nameEn, i.nameAr)}
                    </div>
                    <div className={s.lineMeta}>{i.label}</div>
                    {i.quantity > i.stock && (
                      <div className={s.fieldError}>{i.stock > 0 ? t('common.onlyLeft', { count: i.stock }) : t('common.outOfStock')}</div>
                    )}
                  </div>
                  <span className={s.linePrice}>{money(i.lineTotal, quote.currency)}</span>
                </div>
              ))}
            </div>

            {quote.coupon?.valid ? (
              <div className={s.alertSuccess}>{t('common.couponApplied', { code: quote.coupon.code })}</div>
            ) : (
              <div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input className={s.input} value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder={t('common.couponCode')} aria-label={t('common.couponCode')} maxLength={40} />
                  <button type="button" className={s.btnOutline} style={{ padding: '0 18px', letterSpacing: '0.15em' }} onClick={applyCoupon}>
                    {t('common.apply')}
                  </button>
                </div>
                {quote.coupon && !quote.coupon.valid && <p className={s.fieldError} style={{ marginTop: 6 }}>{quote.coupon.error}</p>}
              </div>
            )}

            <div style={{ marginTop: 18 }}>
              <div className={s.row}>
                <span>{t('common.subtotal')}</span>
                <span>{money(quote.subtotal, quote.currency)}</span>
              </div>
              {quote.discount > 0 && (
                <div className={s.row}>
                  <span>{t('common.discount')}</span>
                  <span>- {money(quote.discount, quote.currency)}</span>
                </div>
              )}
              <div className={s.row}>
                <span>
                  {t('common.shipping')}
                  {quote.shipping.estimatedDays && (
                    <span className={s.muted} style={{ display: 'block', fontSize: 11 }}>
                      {t('common.deliveryEstimate', { days: quote.shipping.estimatedDays })}
                    </span>
                  )}
                </span>
                <span>{quote.shippingFee > 0 ? money(quote.shippingFee, quote.currency) : t('common.free')}</span>
              </div>
              <div className={s.totalRow}>
                <span>{t('common.total')}</span>
                <span>{money(quote.total, quote.currency)}</span>
              </div>
            </div>

            <button type="submit" className={`${s.btn} ${s.block}`} style={{ marginTop: 22 }} disabled={placing || !quote.shipping.available}>
              {placing ? t('checkout.placing') : paymentMethod === 'COD' ? t('checkout.placeOrder') : t('checkout.payNow', { amount: payLabel })}
            </button>
            <p className={s.muted} style={{ marginTop: 12, fontSize: 11, textAlign: 'center' }}>
              {t('checkout.agree')}
            </p>
          </aside>
        </form>
      )}
    </div>
  );
}
