'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import a from '@/components/admin/admin.module.css';
import { PageHeader, Tabs, useAdminApi } from '@/components/admin/ui';
import { Avatar, EmptyState, Loading } from '@/components/admin/blocks';
import { Icon } from '@/components/admin/icons';
import { useAdminToast } from '@/components/admin/AdminShell';

interface Review {
  id: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string;
  product: { nameEn: string; slug: string; image: string | null };
  user: { id: string; name: string | null; email: string };
  verifiedOrder: string | null;
}
interface Awaiting {
  key: string;
  orderNumber: string;
  deliveredAt: string;
  customer: { id: string; name: string | null; email: string; phone: string | null };
  product: { name: string; slug: string; image: string | null };
  reviewUrl: string;
}

type Status = 'pending' | 'approved' | '' | 'awaiting';

const askMessage = (r: Awaiting) => {
  const first = (r.customer.name || '').trim().split(/\s+/)[0];
  const name = first ? first.charAt(0).toUpperCase() + first.slice(1) : 'there';
  return `Hi ${name}! Thank you for your order ${r.orderNumber} from Razi Perfumes. We hope you're enjoying ${r.product.name}. Would you share a quick review? It really helps us and other customers: ${r.reviewUrl}`;
};

export default function AdminReviewsPage() {
  const call = useAdminApi();
  const toast = useAdminToast();
  const router = useRouter();
  const [status, setStatus] = useState<Status>('pending');
  const [rows, setRows] = useState<Review[] | null>(null);
  const [awaiting, setAwaiting] = useState<Awaiting[] | null>(null);

  const load = useCallback(async () => {
    if (status === 'awaiting') {
      setRows(null);
      setAwaiting((await call<Awaiting[]>('/api/admin/reviews?status=awaiting')) ?? []);
    } else {
      setAwaiting(null);
      setRows((await call<Review[]>(`/api/admin/reviews?status=${status}`)) ?? []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  useEffect(() => {
    void load();
  }, [load]);

  const setApproved = async (r: Review, isApproved: boolean) => {
    if (await call(`/api/admin/reviews/${r.id}`, { method: 'PATCH', body: { isApproved } })) {
      toast(isApproved ? 'Review approved — now visible on the product page' : 'Review hidden');
      void load();
      router.refresh(); // update sidebar badge
    }
  };
  const remove = async (r: Review) => {
    if (!confirm('Delete this review permanently?')) return;
    if (await call(`/api/admin/reviews/${r.id}`, { method: 'DELETE' })) {
      toast('Review deleted');
      void load();
      router.refresh();
    }
  };
  const copyLink = async (r: Awaiting) => {
    try {
      await navigator.clipboard.writeText(askMessage(r));
      toast('Message copied — paste it into email or Instagram');
    } catch {
      toast('Could not copy — select the text manually', 'error');
    }
  };

  const loading = status === 'awaiting' ? awaiting === null : rows === null;

  return (
    <>
      <PageHeader
        title="Reviews"
        description="Only customers who bought and received a product can review it (verified purchase). Reviews stay hidden until you approve them. Customers are asked automatically on their order page, account page and in the “Delivered” email."
      />
      <div className={a.filters}>
        <Tabs
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pending', label: 'Awaiting approval' },
            { value: 'approved', label: 'Approved' },
            { value: '', label: 'All' },
            { value: 'awaiting', label: 'Awaiting feedback' },
          ]}
        />
      </div>

      <div className={a.tableWrap}>
        {loading ? (
          <Loading />
        ) : status === 'awaiting' ? (
          awaiting!.length === 0 ? (
            <EmptyState icon="check" title="Everyone has reviewed" text="Delivered purchases without a review appear here, so you can ask the customer for feedback." />
          ) : (
            <table className={`${a.table} stack-table`}>
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Product</th>
                  <th>Order</th>
                  <th>Delivered</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {awaiting!.map((r) => (
                  <tr key={r.key}>
                    <td>
                      <div className={a.person}>
                        <Avatar name={r.customer.name || r.customer.email} size={30} />
                        <div>
                          <Link href={`/admin/customers/${r.customer.id}`} className={a.link}>
                            {r.customer.name || r.customer.email}
                          </Link>
                          <div className={a.muted}>{r.customer.phone || r.customer.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className={a.productStack}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {r.product.image && <img src={r.product.image} alt="" className={a.stackImg} />}
                        <span style={{ fontWeight: 600 }}>{r.product.name}</span>
                      </div>
                    </td>
                    <td>{r.orderNumber}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{new Date(r.deliveredAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</td>
                    <td>
                      <div className={a.rowActions}>
                        {r.customer.phone ? (
                          <a className={a.btnGold} href={`https://wa.me/${r.customer.phone.replace(/\D/g, '').replace(/^00/, '')}?text=${encodeURIComponent(askMessage(r))}`} target="_blank" rel="noopener">
                            <Icon name="chat" size={14} /> Ask on WhatsApp
                          </a>
                        ) : null}
                        <button className={a.btnGhost} onClick={() => copyLink(r)}>
                          <Icon name="file" size={14} /> Copy message
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : rows!.length === 0 ? (
          <EmptyState icon="star" title={status === 'pending' ? 'Nothing waiting for approval' : 'No reviews here'} text="Reviews from verified buyers appear here for you to approve." />
        ) : (
          <table className={`${a.table} stack-table`}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Rating</th>
                <th>Review</th>
                <th>Customer</th>
                <th>Date</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows!.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className={a.productStack}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {r.product.image && <img src={r.product.image} alt="" className={a.stackImg} />}
                      <Link href={`/product/${r.product.slug}`} target="_blank" className={a.link}>
                        {r.product.nameEn}
                      </Link>
                    </div>
                  </td>
                  <td className={a.stars}>
                    {'★'.repeat(r.rating)}
                    {'☆'.repeat(5 - r.rating)}
                  </td>
                  <td style={{ maxWidth: 380 }}>{r.comment}</td>
                  <td>
                    <div className={a.person}>
                      <Avatar name={r.user.name || r.user.email} size={30} />
                      <div>
                        <Link href={`/admin/customers/${r.user.id}`} className={a.link}>
                          {r.user.name || r.user.email}
                        </Link>
                        <div style={{ marginTop: 3 }}>
                          {r.verifiedOrder ? (
                            <span className={`${a.chip} ${a.chipGreen}`} title={`Delivered order ${r.verifiedOrder}`}>
                              ✓ Verified · {r.verifiedOrder}
                            </span>
                          ) : (
                            <span className={`${a.chip} ${a.chipRed}`}>Not a verified buyer</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>{new Date(r.createdAt).toLocaleDateString('en-GB')}</td>
                  <td>
                    <div className={a.rowActions}>
                      {r.isApproved ? (
                        <button className={a.btnGhost} onClick={() => setApproved(r, false)}>
                          Hide
                        </button>
                      ) : (
                        <button className={a.btnGold} onClick={() => setApproved(r, true)}>
                          Approve
                        </button>
                      )}
                      <button className={a.btnDanger} onClick={() => remove(r)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
