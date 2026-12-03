'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import a from '@/components/admin/admin.module.css';
import { PageHeader, Tabs, useAdminApi } from '@/components/admin/ui';
import { Avatar, EmptyState, Loading } from '@/components/admin/blocks';
import { useAdminToast } from '@/components/admin/AdminShell';

interface Review {
  id: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string;
  product: { nameEn: string; slug: string };
  user: { name: string | null; email: string };
}

export default function AdminReviewsPage() {
  const call = useAdminApi();
  const toast = useAdminToast();
  const router = useRouter();
  const [status, setStatus] = useState('pending');
  const [rows, setRows] = useState<Review[] | null>(null);

  const load = useCallback(async () => {
    setRows((await call<Review[]>(`/api/admin/reviews?status=${status}`)) ?? []);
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

  return (
    <>
      <PageHeader title="Reviews" description="Customer reviews are hidden until you approve them." />
      <div className={a.filters}>
        <Tabs
          value={status}
          onChange={setStatus}
          options={[
            { value: 'pending', label: 'Awaiting approval' },
            { value: 'approved', label: 'Approved' },
            { value: '', label: 'All' },
          ]}
        />
      </div>
      <div className={a.tableWrap}>
        {rows === null ? (
          <Loading />
        ) : rows.length === 0 ? (
          <EmptyState icon="star" title={status === 'pending' ? 'Nothing waiting for approval' : 'No reviews here'} text="Customer reviews stay hidden on the store until you approve them." />
        ) : (
          <table className={a.table}>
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
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link href={`/product/${r.product.slug}`} target="_blank" className={a.link}>
                      {r.product.nameEn}
                    </Link>
                  </td>
                  <td className={a.stars}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</td>
                  <td style={{ maxWidth: 380 }}>{r.comment}</td>
                  <td>
                    <div className={a.person}>
                      <Avatar name={r.user.name || r.user.email} size={30} />
                      <div>
                        {r.user.name || '—'}
                        <div className={a.muted}>{r.user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>{new Date(r.createdAt).toLocaleDateString('en-GB')}</td>
                  <td>
                    <div className={a.rowActions}>
                    {r.isApproved ? (
                      <button className={a.btnGhost} onClick={() => setApproved(r, false)}>Hide</button>
                    ) : (
                      <button className={a.btnGold} onClick={() => setApproved(r, true)}>Approve</button>
                    )}{' '}
                    <button className={a.btnDanger} onClick={() => remove(r)}>Delete</button>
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
