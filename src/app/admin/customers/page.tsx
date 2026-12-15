'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import a from '@/components/admin/admin.module.css';
import { PageHeader, SearchInput, kd, useAdminApi } from '@/components/admin/ui';
import { Avatar, EmptyState, Loading } from '@/components/admin/blocks';

interface Customer {
  id: string;
  name: string | null;
  email: string;
  phone: string | null;
  role: string;
  createdAt: string;
  emailVerified: string | null;
  lastLoginAt: string | null;
  loginCount: number;
  _count: { enquiries: number; productViews: number; wishlistItems: number };
  orders: number;
  spentKWD: number;
}

export default function AdminCustomersPage() {
  const call = useAdminApi();
  const [rows, setRows] = useState<Customer[] | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    const t = setTimeout(async () => setRows((await call<Customer[]>(`/api/admin/customers${q ? `?q=${encodeURIComponent(q)}` : ''}`)) ?? []), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <>
      <PageHeader title="Customers" description="Registered accounts, most recently active first. Open a customer to see their recently viewed products, WhatsApp enquiries, wishlist and orders." />
      <div className={a.filters}>
        <SearchInput placeholder="Search name, email or phone" value={q} onChange={setQ} />
        {rows && <span className={`${a.muted} ${a.filterEnd}`}>{rows.length} customer{rows.length === 1 ? '' : 's'}</span>}
      </div>
      <div className={a.tableWrap}>
        {rows === null ? (
          <Loading />
        ) : rows.length === 0 ? (
          <EmptyState icon="users" title={q ? 'No customers match' : 'No customers yet'} text={q ? 'Try a different name, email or phone.' : 'Customers appear here when they create an account.'} />
        ) : (
          <table className={`${a.table} stack-table`}>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Joined</th>
                <th>Last login</th>
                <th>Activity</th>
                <th>Orders</th>
                <th>Spent</th>
                <th>Role</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div className={a.person}>
                      <Avatar name={c.name || c.email} />
                      <div>
                        <Link href={`/admin/customers/${c.id}`} className={a.link}>
                          {c.name || c.email}
                        </Link>
                        <div className={a.muted}>
                          {c.email} {c.emailVerified && <span title="Email verified" style={{ color: '#1d5235' }}>✓</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>{c.phone || <span className={a.muted}>—</span>}</td>
                  <td>{new Date(c.createdAt).toLocaleDateString('en-GB')}</td>
                  <td>
                    {c.lastLoginAt ? new Date(c.lastLoginAt).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : <span className={a.muted}>—</span>}
                    <div className={a.muted}>{c.loginCount} sign-ins</div>
                  </td>
                  <td className={a.muted}>
                    {c._count.productViews} viewed · {c._count.enquiries} enquiries · {c._count.wishlistItems} wishlisted
                  </td>
                  <td>{c.orders}</td>
                  <td><strong>{kd(c.spentKWD)}</strong></td>
                  <td>
                    <span className={`${a.chip} ${c.role === 'ADMIN' ? a.chipGold : ''}`}>{c.role}</span>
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
