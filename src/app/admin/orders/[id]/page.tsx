'use client';
import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import a from '@/components/admin/admin.module.css';
import { PageHeader, StatusChip, Switch, useAdminApi } from '@/components/admin/ui';
import { Avatar, Loading } from '@/components/admin/blocks';
import { Icon } from '@/components/admin/icons';
import Dropdown from '@/components/Dropdown';
import { ORDER_STATUSES, niceStatus, useNotifyPreference, useOrderStatusSaver } from '@/components/admin/OrderStatusControls';
import { useAdminToast } from '@/components/admin/AdminShell';
import { formatMoney } from '@/lib/money';
import { getCountry } from '@/lib/countries';
import type { OrderDTO } from '@/lib/order-dto';

type AdminOrder = OrderDTO & { customer: { id: string; name: string | null; email: string } | null; paymentProvider: string | null; locale: string };

export default function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const call = useAdminApi();
  const toast = useAdminToast();
  const [order, setOrder] = useState<AdminOrder | null>(null);
  const [orderStatus, setOrderStatus] = useState('');
  const [note, setNote] = useState('');
  const [notify, setNotify] = useNotifyPreference();
  const saveStatus = useOrderStatusSaver();
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const o = await call<AdminOrder>(`/api/admin/orders/${id}`);
    if (o) {
      setOrder(o);
      setOrderStatus(o.orderStatus);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (!order) return <Loading />;
  const m = (n: number) => formatMoney(n, order.currency);
  const addr = order.shippingAddress as Record<string, string>;

  const update = async (body: Record<string, unknown>, success: string) => {
    setBusy(true);
    const res = await call<OrderDTO>(`/api/admin/orders/${id}`, { method: 'PATCH', body: { ...body, note: note || null, notify } });
    setBusy(false);
    if (res) {
      toast(success);
      setNote('');
      void load();
    }
  };

  return (
    <>
      <PageHeader
        back={{ href: '/admin/orders', label: 'All orders' }}
        title={`Order ${order.orderNumber}`}
        description={`Placed ${new Date(order.createdAt).toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'short' })} · ${order.locale === 'ar' ? 'Arabic' : 'English'} storefront`}
        actions={
          <a href={`/admin/orders/${id}/invoice`} target="_blank" rel="noopener" className={a.btn}>
            <Icon name="file" size={15} /> Print invoice
          </a>
        }
      />

      <div className={a.cols2}>
        <div>
          <div className={a.panel} style={{ marginTop: 0 }}>
            <div className={a.panelTitle}>Items</div>
            <table className={a.table}>
              <thead>
                <tr>
                  <th />
                  <th>Product</th>
                  <th>Unit</th>
                  <th>Qty</th>
                  <th style={{ textAlign: 'end' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {i.image && <img src={i.image} alt="" className={a.thumb} />}
                    </td>
                    <td>
                      {i.productId ? (
                        <Link href={`/admin/products/${i.productId}`} className={a.link}>
                          {i.name}
                        </Link>
                      ) : (
                        i.name
                      )}
                      <div className={a.muted}>{i.sizeLabel}</div>
                    </td>
                    <td>{m(i.unitPrice)}</td>
                    <td>{i.quantity}</td>
                    <td style={{ textAlign: 'end' }}>{m(i.unitPrice * i.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className={a.summary}>
              <div className={a.sumRow}><span>Subtotal</span><span>{m(order.subtotal)}</span></div>
              {order.discount > 0 && (
                <div className={a.sumRow}><span>Discount {order.couponCode && `(${order.couponCode})`}</span><span>- {m(order.discount)}</span></div>
              )}
              <div className={a.sumRow}><span>Shipping</span><span>{order.shippingFee > 0 ? m(order.shippingFee) : 'Free'}</span></div>
              <div className={`${a.sumRow} ${a.sumTotal}`}>
                <span>Total</span>
                <span>{m(order.total)}</span>
              </div>
            </div>
          </div>

          <div className={a.panel}>
            <div className={a.panelTitle}>Timeline</div>
            <ol className={a.timeline}>
              {order.events.map((e, i) => (
                <li key={i}>
                  <StatusChip status={e.status} /> <span className={a.muted}>{new Date(e.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  {e.note && <div className={a.muted} style={{ marginTop: 4 }}>{e.note}</div>}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <div>
          <div className={a.panel} style={{ marginTop: 0 }}>
            <div className={a.panelTitle}>Status</div>
            <div className={a.chipRow} style={{ marginBottom: 14 }}>
              <StatusChip status={order.orderStatus} /> <StatusChip status={order.paymentStatus} /> <span className={a.muted}>{order.paymentMethod}{order.paymentProvider ? ` via ${order.paymentProvider}` : ''}</span>
            </div>
            {order.paymentReference && <p className={a.muted} style={{ marginBottom: 12 }}>Payment ref: {order.paymentReference}</p>}
            <div className={a.field}>
              <span className={a.label}>Fulfilment status</span>
              <Dropdown
                className={a.select}
                ariaLabel="Fulfilment status"
                value={orderStatus}
                disabled={busy}
                onChange={async (v) => {
                  setOrderStatus(v);
                  setBusy(true);
                  const res = await saveStatus(order, { orderStatus: v }, { notify, note });
                  setBusy(false);
                  if (res) {
                    setNote('');
                    void load();
                  } else setOrderStatus(order.orderStatus);
                }}
                options={ORDER_STATUSES.map((s) => ({ value: s, label: niceStatus(s) }))}
              />
              <span className={a.help}>{busy ? 'Saving…' : 'Saves as soon as you choose.'}</span>
            </div>
            <div className={a.field} style={{ marginTop: 12 }}>
              <span className={a.label}>Note for the next change (optional)</span>
              <textarea className={a.textarea} style={{ minHeight: 60 }} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Tracking number 123… — write it before changing the status" />
            </div>
            <div style={{ marginTop: 14 }}>
              <Switch checked={notify} onChange={setNotify} label="Email the customer about status changes" />
            </div>
            <hr className={a.divider} />
            <div className={a.toolbar} style={{ marginBottom: 0 }}>
              {order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID' && order.orderStatus !== 'CANCELLED' && (
                <button className={a.btn} disabled={busy} onClick={() => update({ paymentStatus: 'PAID' }, 'Marked as paid')}>
                  Mark COD as paid
                </button>
              )}
              {order.paymentStatus === 'PAID' && (
                <button
                  className={a.btnDanger}
                  disabled={busy}
                  onClick={() => confirm('Mark this order as refunded? Issue the refund in your payment gateway / cash first.') && update({ paymentStatus: 'REFUNDED' }, 'Marked as refunded')}
                >
                  Mark as refunded
                </button>
              )}
            </div>
          </div>

          <div className={a.panel}>
            <div className={a.panelTitle}>Customer</div>
            <div className={a.info}>
              <div className={a.person}>
                <Avatar name={order.customer?.name || String(addr.fullName || order.email)} />
                <div>
                  {order.customer ? (
                    <Link href={`/admin/customers/${order.customer.id}`} className={a.link}>
                      {order.customer.name || order.customer.email}
                    </Link>
                  ) : (
                    <>
                      <strong>{addr.fullName}</strong> <span className={a.chip}>Guest</span>
                    </>
                  )}
                </div>
              </div>
              <div className={a.infoRow}>
                <Icon name="mail" size={15} />
                <a href={`mailto:${order.email}`} className={a.link}>{order.email}</a>
              </div>
              <div className={a.infoRow}>
                <Icon name="chat" size={15} />
                <a href={`tel:${order.phone}`}>{order.phone}</a>
              </div>
            </div>
          </div>

          <div className={a.panel}>
            <div className={a.panelTitle}>Shipping address</div>
            <p className={a.infoRow} style={{ fontSize: 13, lineHeight: 1.7 }}>
              <Icon name="pin" size={15} />
              <span>
              <strong>{addr.fullName}</strong> · {addr.phone}
              <br />
              {[addr.area, addr.block && `Block ${addr.block}`, addr.street && `Street ${addr.street}`, addr.building && `Building ${addr.building}`, addr.floor && `Floor ${addr.floor}`, addr.apartment && `Apt ${addr.apartment}`].filter(Boolean).join(', ')}
              <br />
              {addr.city}, {getCountry(order.country).nameEn}
              {addr.notes && (
                <>
                  <br />
                  <em className={a.muted}>Notes: {addr.notes}</em>
                </>
              )}
              </span>
            </p>
            {order.notes && <p className={a.muted}>Order notes: {order.notes}</p>}
          </div>
        </div>
      </div>
    </>
  );
}
