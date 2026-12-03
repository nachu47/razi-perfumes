'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import a from '@/components/admin/admin.module.css';
import { PageHeader, SearchInput, Tabs, useAdminApi } from '@/components/admin/ui';
import { Avatar, EmptyState, Loading } from '@/components/admin/blocks';
import { Icon } from '@/components/admin/icons';
import { useAdminToast } from '@/components/admin/AdminShell';

type Kind = 'WISHLIST' | 'CART';
interface Product {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  stock: number;
  label?: string;
  quantity?: number;
  addedAt: string;
}
interface Row {
  user: { id: string; name: string | null; email: string; phone: string | null; lastLoginAt: string | null };
  products: Product[];
  activityAt: string;
  lastReminder: { channel: string; createdAt: string } | null;
  reminderCount: number;
  message: string;
}
interface Data {
  kind: Kind;
  emailConfigured: boolean;
  counts: Record<Kind, number>;
  rows: Row[];
}
interface Templates {
  reminderWishlistTemplate: string;
  reminderCartTemplate: string;
}

const LOW = 5;

function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  const units: [number, string][] = [
    [60, 'minute'],
    [3600, 'hour'],
    [86400, 'day'],
    [604800, 'week'],
    [2592000, 'month'],
  ];
  let out = '';
  for (const [size, name] of units) {
    if (s >= size) {
      const n = Math.floor(s / size);
      out = `${n} ${name}${n === 1 ? '' : 's'} ago`;
    }
  }
  return out;
}

export default function AdminRemindersPage() {
  const call = useAdminApi();
  const toast = useAdminToast();
  const [kind, setKind] = useState<Kind>('WISHLIST');
  const [q, setQ] = useState('');
  const [data, setData] = useState<Data | null>(null);
  const [compose, setCompose] = useState<{ row: Row; channel: 'WHATSAPP' | 'EMAIL'; message: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [templates, setTemplates] = useState<Templates | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ kind, ...(q ? { q } : {}) });
    setData(await call<Data>(`/api/admin/reminders?${qs}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, q]);
  useEffect(() => {
    setData(null);
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const openTemplates = async () => {
    setShowTemplates(true);
    if (!templates) setTemplates(await call<Templates>('/api/admin/reminders/templates'));
  };
  const saveTemplates = async () => {
    if (!templates) return;
    const res = await call<Templates>('/api/admin/reminders/templates', { method: 'PUT', body: templates });
    if (res) {
      setTemplates(res);
      setShowTemplates(false);
      toast('Templates saved');
      void load();
    }
  };

  const send = async () => {
    if (!compose) return;
    const { row, channel, message } = compose;
    let waWindow: Window | null = null;
    if (channel === 'WHATSAPP') {
      // Open synchronously (inside the click) so pop-up blockers allow it.
      // (No 'noopener' feature: with it, window.open always returns null and we
      // couldn't tell a blocked pop-up from an opened one. Detach the opener instead.)
      waWindow = window.open(`https://wa.me/${row.user.phone!.replace(/\D/g, '').replace(/^00/, '')}?text=${encodeURIComponent(message)}`, '_blank');
      if (waWindow) waWindow.opener = null;
    }
    setSending(true);
    const res = await call<{ emailDelivered: boolean | null }>('/api/admin/reminders', { body: { userId: row.user.id, kind, channel, message } });
    setSending(false);
    if (!res) return;
    if (channel === 'EMAIL') toast(res.emailDelivered ? `Email sent to ${row.user.email}` : 'Saved — but email isn’t set up yet, so it was not delivered', res.emailDelivered ? 'success' : 'error');
    else toast(waWindow === null ? 'Logged — allow pop-ups to open WhatsApp automatically' : 'WhatsApp opened — press send there');
    setCompose(null);
    void load();
  };

  const isCart = kind === 'CART';

  return (
    <>
      <PageHeader
        title="Wishlist & cart reminders"
        description="Customers who saved products or left them in their cart. Send a friendly reminder on WhatsApp or by email — low stock is mentioned automatically to create urgency."
        actions={
          <button className={a.btnGhost} onClick={openTemplates}>
            <Icon name="file" size={15} /> Message templates
          </button>
        }
      />

      {data && !data.emailConfigured && (
        <div className={a.notice}>
          <Icon name="mail" size={18} />
          <div>
            <strong>Email isn’t connected yet.</strong> WhatsApp reminders work now. To deliver emails, create a free account at resend.com and add <code>RESEND_API_KEY</code> in Vercel → Settings → Environment Variables, then redeploy.
          </div>
        </div>
      )}

      <div className={a.filters}>
        <Tabs
          value={kind}
          onChange={setKind}
          options={[
            { value: 'WISHLIST', label: `Wishlist${data ? ` · ${data.counts.WISHLIST}` : ''}` },
            { value: 'CART', label: `Left in cart${data ? ` · ${data.counts.CART}` : ''}` },
          ]}
        />
        <SearchInput placeholder="Search name, email or phone" value={q} onChange={setQ} />
      </div>

      <div className={a.tableWrap}>
        {data === null ? (
          <Loading />
        ) : data.rows.length === 0 ? (
          <EmptyState
            icon={isCart ? 'cart' : 'heart'}
            title={q ? 'No matching customers' : isCart ? 'No carts waiting' : 'No wishlists yet'}
            text={isCart ? 'When a signed-in customer leaves products in their cart, they appear here.' : 'When a signed-in customer saves a product to their wishlist, they appear here.'}
          />
        ) : (
          <table className={a.table}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>{isCart ? 'In cart' : 'Saved products'}</th>
                <th>{isCart ? 'Cart updated' : 'Last saved'}</th>
                <th>Last reminder</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => {
                const low = r.products.filter((p) => p.stock > 0 && p.stock <= LOW);
                const out = r.products.filter((p) => p.stock <= 0);
                return (
                  <tr key={r.user.id}>
                    <td style={{ minWidth: 220 }}>
                      <div className={a.person}>
                        <Avatar name={r.user.name || r.user.email} />
                        <div>
                          <Link href={`/admin/customers/${r.user.id}`} className={a.link}>
                            {r.user.name || r.user.email}
                          </Link>
                          <div className={a.muted}>{r.user.email}</div>
                          <div className={a.muted}>{r.user.phone || <em>No phone</em>}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ minWidth: 260 }}>
                      <div className={a.productStack}>
                        {r.products
                          .filter((p) => p.image)
                          .slice(0, 4)
                          .map((p) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={p.id + (p.label ?? '')} src={p.image!} alt="" title={p.name} className={a.stackImg} />
                          ))}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600 }}>
                            {r.products[0]!.name}
                            {r.products[0]!.label ? <span className={a.muted}> · {r.products[0]!.label}</span> : null}
                          </div>
                          {r.products.length > 1 && <div className={a.muted}>+ {r.products.length - 1} more</div>}
                          <div className={a.chipRow} style={{ marginTop: 4 }}>
                            {low.length > 0 && <span className={`${a.chip} ${a.chipGold}`}>Only {Math.min(...low.map((p) => p.stock))} left</span>}
                            {out.length > 0 && <span className={`${a.chip} ${a.chipRed}`}>{out.length} sold out</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>{ago(r.activityAt)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {r.lastReminder ? (
                        <>
                          <span className={`${a.chip} ${a.chipGreen}`}>{r.lastReminder.channel === 'EMAIL' ? 'Email' : 'WhatsApp'}</span>
                          <div className={a.muted} style={{ marginTop: 4 }}>
                            {ago(r.lastReminder.createdAt)}
                            {r.reminderCount > 1 ? ` · ${r.reminderCount} sent` : ''}
                          </div>
                        </>
                      ) : (
                        <span className={a.muted}>Not yet</span>
                      )}
                    </td>
                    <td>
                      <div className={a.rowActions}>
                        <button
                          className={a.btnGold}
                          disabled={!r.user.phone}
                          title={r.user.phone ? 'Send on WhatsApp' : 'No phone number on this account'}
                          onClick={() => setCompose({ row: r, channel: 'WHATSAPP', message: r.message })}
                        >
                          <Icon name="chat" size={14} /> WhatsApp
                        </button>
                        <button className={a.btnGhost} onClick={() => setCompose({ row: r, channel: 'EMAIL', message: r.message })}>
                          <Icon name="mail" size={14} /> Email
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {compose && (
        <div className={a.modalBackdrop} onClick={(e) => e.target === e.currentTarget && setCompose(null)}>
          <div className={a.modal} style={{ maxWidth: 600 }}>
            <h2 className={a.modalTitle}>
              {compose.channel === 'WHATSAPP' ? 'WhatsApp' : 'Email'} reminder to {compose.row.user.name || compose.row.user.email}
            </h2>
            <div className={a.person} style={{ marginBottom: 16 }}>
              <Avatar name={compose.row.user.name || compose.row.user.email} />
              <div>
                <strong>{compose.row.user.name || '—'}</strong>
                <div className={a.muted}>{compose.channel === 'WHATSAPP' ? compose.row.user.phone : compose.row.user.email}</div>
              </div>
            </div>
            <div className={a.field}>
              <span className={a.label}>Message</span>
              <textarea className={a.textarea} style={{ minHeight: 150 }} value={compose.message} onChange={(e) => setCompose({ ...compose, message: e.target.value })} maxLength={2000} />
              <span className={a.help}>
                {compose.channel === 'WHATSAPP'
                  ? 'WhatsApp opens with this text ready — just press send there.'
                  : 'Sent as a branded email with the product pictures and a button to the store.'}
              </span>
            </div>
            <div className={a.formActions}>
              <button className={a.btnGhost} onClick={() => setCompose(null)}>
                Cancel
              </button>
              <button className={a.btnGold} disabled={sending || compose.message.trim().length < 5} onClick={send}>
                {sending ? 'Sending…' : compose.channel === 'WHATSAPP' ? 'Open WhatsApp' : 'Send email'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showTemplates && (
        <div className={a.modalBackdrop} onClick={(e) => e.target === e.currentTarget && setShowTemplates(false)}>
          <div className={a.modal} style={{ maxWidth: 680 }}>
            <h2 className={a.modalTitle}>Message templates</h2>
            {!templates ? (
              <Loading />
            ) : (
              <>
                <p className={a.help} style={{ marginBottom: 16, fontSize: 12 }}>
                  These fill in automatically: <code>{'{name}'}</code> first name · <code>{'{products}'}</code> product names · <code>{'{urgency}'}</code> “— hurry, only 3 left in stock!” when stock is low (otherwise a full stop) · <code>{'{link}'}</code> link to the product, wishlist or cart.
                </p>
                <div className={a.field}>
                  <span className={a.label}>Wishlist reminder</span>
                  <textarea className={a.textarea} value={templates.reminderWishlistTemplate} onChange={(e) => setTemplates({ ...templates, reminderWishlistTemplate: e.target.value })} />
                </div>
                <div className={a.field} style={{ marginTop: 14 }}>
                  <span className={a.label}>Cart reminder</span>
                  <textarea className={a.textarea} value={templates.reminderCartTemplate} onChange={(e) => setTemplates({ ...templates, reminderCartTemplate: e.target.value })} />
                </div>
                <div className={a.formActions}>
                  <button className={a.btnGhost} onClick={() => setShowTemplates(false)}>
                    Cancel
                  </button>
                  <button className={a.btnGold} onClick={saveTemplates}>
                    Save templates
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
