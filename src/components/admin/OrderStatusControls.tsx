'use client';
import { useEffect, useState } from 'react';
import a from './admin.module.css';
import Dropdown from '../Dropdown';
import { statusChipClass, useAdminApi } from './ui';
import { useAdminToast } from './AdminShell';
import type { OrderDTO } from '@/lib/order-dto';

export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;
export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] as const;

export const niceStatus = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

const FLOW: string[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

/** A status chip that opens a dropdown and reports the chosen status. */
export function StatusSelect({ value, kind, onChange, disabled }: { value: string; kind: 'order' | 'payment'; onChange: (v: string) => void; disabled?: boolean }) {
  const list = kind === 'order' ? ORDER_STATUSES : PAYMENT_STATUSES;
  return (
    <div className={a.statusSelect}>
      <Dropdown
        className={`${a.chip} ${statusChipClass(value)} ${a.chipButton}`}
        ariaLabel={kind === 'order' ? 'Order status' : 'Payment status'}
        value={value}
        onChange={onChange}
        disabled={disabled}
        options={list.map((s) => ({ value: s, label: niceStatus(s) }))}
      />
    </div>
  );
}

/** "Email the customer about status changes" preference, remembered in this browser. */
export function useNotifyPreference(): [boolean, (v: boolean) => void] {
  const [notify, setNotify] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem('razi-admin-notify') === '0') setNotify(false);
    } catch {}
  }, []);
  const set = (v: boolean) => {
    setNotify(v);
    try {
      localStorage.setItem('razi-admin-notify', v ? '1' : '0');
    } catch {}
  };
  return [notify, set];
}

/**
 * Saves a status change immediately (no "Update" button). Asks first for the
 * changes that are hard to undo: cancelling (stock is returned), refunding,
 * un-paying, or moving an order backwards in the fulfilment flow.
 */
export function useOrderStatusSaver() {
  const call = useAdminApi();
  const toast = useAdminToast();
  return async function save(
    order: Pick<OrderDTO, 'id' | 'orderNumber' | 'orderStatus' | 'paymentStatus'>,
    change: { orderStatus?: string; paymentStatus?: string },
    opts: { notify: boolean; note?: string | null },
  ): Promise<OrderDTO | null> {
    if (change.orderStatus) {
      const from = order.orderStatus;
      const to = change.orderStatus;
      if (to === 'CANCELLED' && !confirm(`Cancel order ${order.orderNumber}? Its items go back into stock.`)) return null;
      if (to !== 'CANCELLED' && from !== 'CANCELLED' && FLOW.indexOf(to) < FLOW.indexOf(from) && !confirm(`Move order ${order.orderNumber} back from ${niceStatus(from)} to ${niceStatus(to)}?`)) return null;
    }
    if (change.paymentStatus) {
      if (change.paymentStatus === 'REFUNDED' && !confirm(`Mark ${order.orderNumber} as refunded? Issue the refund (gateway or cash) first.`)) return null;
      if (order.paymentStatus === 'PAID' && change.paymentStatus !== 'REFUNDED' && !confirm(`${order.orderNumber} is marked as paid. Change it to ${niceStatus(change.paymentStatus)}?`)) return null;
    }
    const res = await call<OrderDTO>(`/api/admin/orders/${order.id}`, { method: 'PATCH', body: { ...change, note: opts.note || null, notify: opts.notify } });
    if (res) {
      const what = change.orderStatus ? niceStatus(change.orderStatus) : `payment ${niceStatus(change.paymentStatus!).toLowerCase()}`;
      toast(`${order.orderNumber} → ${what} · saved${change.orderStatus && opts.notify ? ', customer notified' : ''}`);
    }
    return res;
  };
}
