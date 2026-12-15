'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import a from '@/components/admin/admin.module.css';
import { PageHeader, SearchInput, Switch, useAdminApi } from '@/components/admin/ui';
import { StatusSelect, useNotifyPreference, useOrderStatusSaver } from '@/components/admin/OrderStatusControls';
import { Avatar, EmptyState, Loading } from '@/components/admin/blocks';
import { formatMoney } from '@/lib/money';
import type { OrderDTO } from '@/lib/order-dto';
import Dropdown from '@/components/Dropdown';

const nice = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');


export default function AdminOrdersPage() {
  const call = useAdminApi();
  const params = useSearchParams();
  const [filters, setFilters] = useState({ q: '', status: '', payment: '', method: '', from: '', to: '', userId: params.get('userId') ?? '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: OrderDTO[]; total: number; pageCount: number } | null>(null);
  const [notify, setNotify] = useNotifyPreference();
  const [saving, setSaving] = useState<string | null>(null);
  const saveStatus = useOrderStatusSaver();

  const change = async (o: OrderDTO, c: { orderStatus?: string; paymentStatus?: string }) => {
    setSaving(o.id);
    const updated = await saveStatus(o, c, { notify });
    setSaving(null);
    // Re-confirming can also change payment/stock state, so take the server's copy.
    if (updated) setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === o.id ? { ...x, ...updated } : x)) } : d));
  };

  const load = useCallback(async () => {
    const qs = new URLSearchParams(Object.entries({ ...filters, page: String(page) }).filter(([, v]) => v));
    setData(await call(`/api/admin/orders?${qs}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, page]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const set = (k: keyof typeof filters) => (e: { target: { value: string } }) => {
    setPage(1);
    setFilters({ ...filters, [k]: e.target.value });
  };

  return (
    <>
      <PageHeader
        title="Orders"
        description="Change an order’s status or payment right in the list — it saves instantly. Open an order for details, notes and the invoice."
        actions={<Switch checked={notify} onChange={setNotify} label="Email customers on status change" />}
      />
      <div className={a.filters}>
        <SearchInput placeholder="Order #, email or phone" value={filters.q} onChange={(v) => set('q')({ target: { value: v } })} />
        <div style={{ minWidth: 150 }}>
          <Dropdown className={a.select} ariaLabel="Order status" value={filters.status} onChange={(v) => set('status')({ target: { value: v } })}
            options={[{ value: '', label: 'All statuses' }, ...['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'].map((s) => ({ value: s, label: nice(s) }))]} />
        </div>
        <div style={{ minWidth: 150 }}>
          <Dropdown className={a.select} ariaLabel="Payment status" value={filters.payment} onChange={(v) => set('payment')({ target: { value: v } })}
            options={[{ value: '', label: 'All payments' }, ...['PENDING', 'PAID', 'FAILED', 'REFUNDED'].map((s) => ({ value: s, label: nice(s) }))]} />
        </div>
        <div style={{ minWidth: 150 }}>
          <Dropdown className={a.select} ariaLabel="Payment method" value={filters.method} onChange={(v) => set('method')({ target: { value: v } })}
            options={[{ value: '', label: 'All methods' }, { value: 'COD', label: 'Cash on delivery' }, { value: 'KNET', label: 'KNET' }, { value: 'CARD', label: 'Card' }, { value: 'APPLE_PAY', label: 'Apple Pay' }]} />
        </div>
        <input className={a.input} type="date" value={filters.from} onChange={set('from')} aria-label="From date" title="From date" />
        <span className={a.muted}>to</span>
        <input className={a.input} type="date" value={filters.to} onChange={set('to')} aria-label="To date" title="To date" />
        {filters.userId && (
          <button className={a.btnGhost} onClick={() => setFilters({ ...filters, userId: '' })}>
            Customer filter ✕
          </button>
        )}
      </div>
      <div className={a.tableWrap}>
        {data === null ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <EmptyState icon="orders" title="No orders found" text="Try changing the filters — new orders appear here as soon as customers check out." />
        ) : (
          <table className={`${a.table} stack-table`}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id} style={saving === o.id ? { opacity: 0.6 } : undefined}>
                  <td>
                    <Link href={`/admin/orders/${o.id}`} className={a.link}>
                      {o.orderNumber}
                    </Link>
                  </td>
                  <td>{new Date(o.createdAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td>
                    <div className={a.person}>
                      <Avatar name={String(o.shippingAddress.fullName || o.email)} size={30} />
                      <div>
                        {String(o.shippingAddress.fullName ?? '')}
                        <div className={a.muted}>{o.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td>
                    <StatusSelect kind="order" value={o.orderStatus} disabled={saving === o.id} onChange={(v) => change(o, { orderStatus: v })} />
                  </td>
                  <td>
                    <div className={a.chipRow} style={{ flexWrap: 'nowrap' }}>
                      <StatusSelect kind="payment" value={o.paymentStatus} disabled={saving === o.id} onChange={(v) => change(o, { paymentStatus: v })} />
                      <span className={a.muted}>{o.paymentMethod}</span>
                    </div>
                  </td>
                  <td><strong>{formatMoney(o.total, o.currency)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {data && data.pageCount > 1 && (
        <div className={a.pager}>
          <button className={a.btnGhost} disabled={page <= 1} onClick={() => setPage(page - 1)}>
            ← Previous
          </button>
          <span className={a.muted}>
            Page {page} of {data.pageCount} · {data.total} orders
          </span>
          <button className={a.btnGhost} disabled={page >= data.pageCount} onClick={() => setPage(page + 1)}>
            Next →
          </button>
        </div>
      )}
    </>
  );
}
