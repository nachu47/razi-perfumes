'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { signOut } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import s from '@/styles/page.module.css';
import ac from './Account.module.css';
import { useStore } from '../providers/StoreProvider';
import { api } from '@/lib/client-api';
import { formatMoney } from '@/lib/money';
import { getCountry, type CountryCode } from '@/lib/countries';
import { AddressFields, errorsFromDetails } from './CheckoutView';
import type { OrderDTO } from '@/lib/order-dto';
import type { ReviewablePurchase } from '@/lib/reviews';
import ReviewPrompt from '../ReviewPrompt';

type Tab = 'dashboard' | 'orders' | 'addresses' | 'profile' | 'password';
interface Profile {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  role: string;
  emailVerified: string | null;
  hasPassword: boolean;
  createdAt: string;
}
interface Address {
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
}

const ICONS = {
  home: 'M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  bag: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
  pin: 'M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0zM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  heart: 'M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z',
  logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  chevron: 'm9 18 6-6-6-6',
} as const;

function Svg({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={ac.icon}>
      <path d={d} />
    </svg>
  );
}

function Panel({ title, hint, children, action }: { title: string; hint?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className={ac.panel}>
      <div className={ac.panelHead}>
        <div>
          <h2 className={ac.panelTitle}>{title}</h2>
          {hint && <p className={ac.muted}>{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function chip(status: string) {
  if (['DELIVERED', 'PAID', 'CONFIRMED', 'SHIPPED'].includes(status)) return s.chipGreen;
  if (['CANCELLED', 'FAILED', 'REFUNDED'].includes(status)) return s.chipRed;
  return s.chipGold;
}

function OrdersTable({ orders }: { orders: OrderDTO[] }) {
  const t = useTranslations();
  const locale = useLocale();
  if (!orders.length) {
    return (
      <div className={ac.empty}>
        <span className={ac.emptyIcon}>
          <Svg d={ICONS.bag} size={22} />
        </span>
        <p>{t('account.noOrders')}</p>
        <Link href="/shop" className={s.btn}>
          {t('common.continueShopping')}
        </Link>
      </div>
    );
  }
  return (
    <div className={ac.orderList}>
      {orders.map((o) => {
        const count = o.items.reduce((n, i) => n + i.quantity, 0);
        return (
          <Link key={o.id} href={`/account/orders/${o.orderNumber}`} className={ac.orderCard}>
            <div className={ac.orderThumbs}>
              {o.items.slice(0, 3).map((i) =>
                i.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i.id} src={i.image} alt="" />
                ) : (
                  <span key={i.id} />
                ),
              )}
            </div>
            <div className={ac.orderMain}>
              <strong>{o.orderNumber}</strong>
              <span className={ac.muted}>
                {new Date(o.createdAt).toLocaleDateString(locale === 'ar' ? 'ar-KW' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · {t('account.items', { count })}
              </span>
            </div>
            <div className={ac.orderChips}>
              <span className={`${s.chip} ${chip(o.orderStatus)}`}>{t(`order.statuses.${o.orderStatus}`)}</span>
              <span className={`${s.chip} ${chip(o.paymentStatus)}`}>{t(`order.paymentStatuses.${o.paymentStatus}`)}</span>
            </div>
            <div className={ac.orderTotal}>{formatMoney(o.total, o.currency, locale)}</div>
            <span className={ac.orderArrow} aria-hidden="true">
              <Svg d={ICONS.chevron} size={16} />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function AddressBook() {
  const t = useTranslations();
  const { toast, country, locale } = useStore();
  const [list, setList] = useState<Address[] | null>(null);
  const [editing, setEditing] = useState<Address | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Address[]>('/api/account/addresses').then(setList).catch(() => setList([])), []);
  useEffect(() => {
    void load();
  }, [load]);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    setErrors({});
    try {
      const { id, ...body } = editing;
      await api(id ? `/api/account/addresses/${id}` : '/api/account/addresses', { method: id ? 'PUT' : 'POST', body: { ...body, isDefault: Boolean(body.isDefault) } });
      toast(t('toast.addressSaved'));
      setEditing(null);
      await load();
    } catch (err) {
      setErrors(errorsFromDetails(err));
      toast(err instanceof Error ? err.message : t('common.genericError'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await api(`/api/account/addresses/${id}`, { method: 'DELETE' });
      toast(t('toast.addressDeleted'));
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.genericError'), 'error');
    }
  };

  const makeDefault = async (a: Address) => {
    const { id, ...body } = a;
    await api(`/api/account/addresses/${id}`, { method: 'PUT', body: { ...body, isDefault: true } }).catch(() => {});
    await load();
  };

  if (editing) {
    return (
      <form onSubmit={save} className={s.form} style={{ maxWidth: 720 }}>
        <AddressFields value={editing} onChange={setEditing} errors={errors} />
        <label className={s.checkbox}>
          <input type="checkbox" checked={Boolean(editing.isDefault)} onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })} />
          {t('account.makeDefault')}
        </label>
        <div className={s.actionsRow}>
          <button className={s.btn} disabled={busy}>
            {busy ? t('common.saving') : t('common.save')}
          </button>
          <button type="button" className={s.btnOutline} onClick={() => setEditing(null)}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div>
      {list === null ? (
        <div className="spinner" />
      ) : list.length === 0 ? (
        <p className={s.empty}>{t('account.noAddresses')}</p>
      ) : (
        <div className={s.addressGrid}>
          {list.map((a) => (
            <div key={a.id} className={`${s.addressCard} ${a.isDefault ? s.addressCardActive : ''}`}>
              {a.isDefault && <span className={`${s.chip} ${s.chipGold}`}>{t('account.default')}</span>}
              <div style={{ marginTop: 8 }}>
                <strong>{a.fullName}</strong> · {a.phone}
                <br />
                {[a.area, a.block && `${t('checkout.block')} ${a.block}`, a.street, a.building].filter(Boolean).join(', ')}
                <br />
                {a.city}, {locale === 'ar' ? getCountry(a.country).nameAr : getCountry(a.country).nameEn}
              </div>
              <div className={s.actionsRow}>
                <button className={s.linkBtn} onClick={() => setEditing(a)}>
                  {t('common.edit')}
                </button>
                <button className={s.linkBtn} onClick={() => remove(a.id!)}>
                  {t('common.delete')}
                </button>
                {!a.isDefault && (
                  <button className={s.linkBtn} onClick={() => makeDefault(a)}>
                    {t('account.makeDefault')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      <button
        className={s.btn}
        style={{ marginTop: 24 }}
        onClick={() => setEditing({ fullName: '', phone: '', country: country.code, city: '', area: '', street: '', building: '' })}
      >
        {t('account.addAddress')}
      </button>
    </div>
  );
}

function ProfileForm({ profile, onSaved }: { profile: Profile; onSaved: () => void }) {
  const t = useTranslations();
  const { toast } = useStore();
  const [name, setName] = useState(profile.name ?? '');
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/account/profile', { method: 'PATCH', body: { name, phone } });
      toast(t('toast.saved'));
      onSaved();
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.genericError'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className={s.form} style={{ maxWidth: 520 }}>
      <div className={s.field}>
        <label className={s.label} htmlFor="pf-name">
          {t('auth.name')}
        </label>
        <input id="pf-name" className={s.input} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="pf-email">
          {t('auth.email')}
        </label>
        <input id="pf-email" className={s.input} value={profile.email} disabled />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="pf-phone">
          {t('auth.phone')}
        </label>
        <input id="pf-phone" className={s.input} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" />
      </div>
      <button className={s.btn} disabled={busy}>
        {busy ? t('common.saving') : t('common.save')}
      </button>
    </form>
  );
}

function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const t = useTranslations();
  const { toast } = useStore();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== confirm) return toast(t('auth.mismatch'), 'error');
    setBusy(true);
    try {
      await api('/api/account/password', { body: { currentPassword: current || undefined, newPassword: next } });
      toast(t('toast.passwordChanged'));
      setCurrent('');
      setNext('');
      setConfirm('');
    } catch (err) {
      toast(err instanceof Error ? err.message : t('common.genericError'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className={s.form} style={{ maxWidth: 520 }}>
      {hasPassword && (
        <div className={s.field}>
          <label className={s.label} htmlFor="pw-current">
            {t('account.currentPassword')}
          </label>
          <input id="pw-current" type="password" className={s.input} value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password" />
        </div>
      )}
      <div className={s.field}>
        <label className={s.label} htmlFor="pw-new">
          {t('auth.newPassword')}
        </label>
        <input id="pw-new" type="password" className={s.input} value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password" />
      </div>
      <div className={s.field}>
        <label className={s.label} htmlFor="pw-confirm">
          {t('auth.confirmPassword')}
        </label>
        <input id="pw-confirm" type="password" className={s.input} value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" />
      </div>
      <button className={s.btn} disabled={busy}>
        {busy ? t('common.saving') : t('auth.resetButton')}
      </button>
    </form>
  );
}

export default function AccountDashboard() {
  const t = useTranslations();
  const locale = useLocale();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { user, toast } = useStore();
  const tab = (params.get('tab') as Tab) || 'dashboard';
  const [profile, setProfile] = useState<Profile | null>(null);
  const [orders, setOrders] = useState<OrderDTO[] | null>(null);

  const loadProfile = useCallback(() => api<Profile>('/api/account/profile').then(setProfile).catch(() => {}), []);
  useEffect(() => {
    void loadProfile();
    api<OrderDTO[]>('/api/account/orders').then(setOrders).catch(() => setOrders([]));
  }, [loadProfile]);

  const verified = params.get('verified');
  const setTab = (next: Tab) => router.replace(next === 'dashboard' ? pathname : `${pathname}?tab=${next}`, { scroll: false });

  const logout = async () => {
    await signOut({ redirect: false });
    toast(t('toast.signedOut'));
    window.location.assign(locale === 'ar' ? '/ar' : '/');
  };

  const { wishlist } = useStore();
  const [addressCount, setAddressCount] = useState<number | null>(null);
  const [toReview, setToReview] = useState<ReviewablePurchase[]>([]);
  useEffect(() => {
    api<ReviewablePurchase[]>('/api/account/reviews').then(setToReview).catch(() => {});
  }, []);
  useEffect(() => {
    api<unknown[]>('/api/account/addresses').then((l) => setAddressCount(l.length)).catch(() => setAddressCount(0));
  }, [tab]);

  const name = profile?.name || user?.name || '';
  const email = profile?.email || user?.email || '';
  const initials = (name || email).replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
  const dateLocale = locale === 'ar' ? 'ar-KW' : 'en-GB';

  const tabs: { id: Tab; label: string; icon: string }[] = [
    { id: 'dashboard', label: t('account.dashboard'), icon: ICONS.home },
    { id: 'orders', label: t('account.orders'), icon: ICONS.bag },
    { id: 'addresses', label: t('account.addresses'), icon: ICONS.pin },
    { id: 'profile', label: t('account.profile'), icon: ICONS.user },
    { id: 'password', label: t('account.password'), icon: ICONS.lock },
  ];

  return (
    <div className={s.container}>
      <nav className={s.breadcrumbs}>
        <Link href="/">{t('common.home')}</Link>
        <span className={s.separator}>/</span>
        <span className={s.current}>{t('account.title')}</span>
      </nav>

      {verified === '1' && <div className={s.alertSuccess} style={{ marginBottom: 24 }}>{t('account.verified')}</div>}
      {verified === '0' && <div className={s.alertError} style={{ marginBottom: 24 }}>{t('account.verifyFailed')}</div>}
      {profile && !profile.emailVerified && !verified && <div className={s.alert} style={{ marginBottom: 24 }}>{t('account.unverified')}</div>}

      <div className={ac.layout}>
        <aside className={ac.side}>
          <div className={ac.profileCard}>
            <span className={ac.avatar}>{initials}</span>
            <div className={ac.profileText}>
              <strong>{name || t('account.title')}</strong>
              <span>{email}</span>
              {profile && (
                <small>{t('account.memberSince', { date: new Date(profile.createdAt).toLocaleDateString(dateLocale, { year: 'numeric', month: 'long' }) })}</small>
              )}
            </div>
          </div>
          <nav className={ac.nav} role="tablist" aria-label={t('account.menu')}>
            {tabs.map((x) => (
              <button key={x.id} role="tab" aria-selected={tab === x.id} className={`${ac.navItem} ${tab === x.id ? ac.navActive : ''}`} onClick={() => setTab(x.id)}>
                <Svg d={x.icon} />
                <span>{x.label}</span>
              </button>
            ))}
            <Link href="/wishlist" className={ac.navItem}>
              <Svg d={ICONS.heart} />
              <span>{t('account.wishlist')}</span>
              {wishlist.length > 0 && <em className={ac.navCount}>{wishlist.length}</em>}
            </Link>
            {user?.role === 'ADMIN' && (
              <a href="/admin" className={`${ac.navItem} ${ac.navGold}`}>
                <Svg d={ICONS.shield} />
                <span>{t('account.admin')}</span>
              </a>
            )}
            <button className={`${ac.navItem} ${ac.navLogout}`} onClick={logout}>
              <Svg d={ICONS.logout} />
              <span>{t('auth.signOut')}</span>
            </button>
          </nav>
        </aside>

        <main className={ac.content}>
          {tab === 'dashboard' && (
            <>
              <div className={ac.welcome}>
                <h1 className={ac.welcomeTitle}>{t('account.welcome', { name: name.split(' ')[0] || '' })}</h1>
                <p>{t('account.welcomeText')}</p>
              </div>
              <div className={ac.stats}>
                <button className={ac.stat} onClick={() => setTab('orders')}>
                  <span className={ac.statIcon}><Svg d={ICONS.bag} size={20} /></span>
                  <strong>{orders?.length ?? '–'}</strong>
                  <span>{t('account.statOrders')}</span>
                </button>
                <Link href="/wishlist" className={ac.stat}>
                  <span className={ac.statIcon}><Svg d={ICONS.heart} size={20} /></span>
                  <strong>{wishlist.length}</strong>
                  <span>{t('account.statWishlist')}</span>
                </Link>
                <button className={ac.stat} onClick={() => setTab('addresses')}>
                  <span className={ac.statIcon}><Svg d={ICONS.pin} size={20} /></span>
                  <strong>{addressCount ?? '–'}</strong>
                  <span>{t('account.statAddresses')}</span>
                </button>
              </div>
              {toReview.some((r) => !r.review) && (
                <ReviewPrompt items={toReview} onlyPending limit={3} title={t('review.dashboardTitle')} subtitle={t('review.dashboardHint')} />
              )}
              <Panel
                title={t('account.recentOrders')}
                action={
                  orders && orders.length > 5 ? (
                    <button className={s.linkBtn} onClick={() => setTab('orders')}>
                      {t('account.viewAll')}
                    </button>
                  ) : undefined
                }
              >
                {orders === null ? <div className="spinner" /> : <OrdersTable orders={orders.slice(0, 5)} />}
              </Panel>
            </>
          )}
          {tab === 'orders' && (
            <Panel title={t('account.orders')} hint={t('account.ordersHint')}>
              {orders === null ? <div className="spinner" /> : <OrdersTable orders={orders} />}
            </Panel>
          )}
          {tab === 'addresses' && (
            <Panel title={t('account.addresses')} hint={t('account.addressesHint')}>
              <AddressBook />
            </Panel>
          )}
          {tab === 'profile' && (
            <Panel title={t('account.profile')} hint={t('account.profileHint')}>
              {profile ? <ProfileForm profile={profile} onSaved={loadProfile} /> : <div className="spinner" />}
            </Panel>
          )}
          {tab === 'password' && (
            <Panel title={t('account.password')} hint={t('account.passwordHint')}>
              {profile ? <PasswordForm hasPassword={profile.hasPassword} /> : <div className="spinner" />}
            </Panel>
          )}
        </main>
      </div>
    </div>
  );
}
