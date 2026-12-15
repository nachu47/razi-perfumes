'use client';
import { useCallback, useEffect, useState } from 'react';
import a from '@/components/admin/admin.module.css';
import { PageHeader, SearchInput, useAdminApi } from '@/components/admin/ui';
import { Avatar, EmptyState, Loading } from '@/components/admin/blocks';
import { useAdminToast } from '@/components/admin/AdminShell';

interface Subscriber {
  id: string;
  email: string;
  createdAt: string;
}

export default function AdminSubscribersPage() {
  const call = useAdminApi();
  const toast = useAdminToast();
  const [rows, setRows] = useState<Subscriber[] | null>(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => setRows((await call<Subscriber[]>('/api/admin/subscribers')) ?? []), [call]);
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const remove = async (s: Subscriber) => {
    if (!confirm(`Remove ${s.email} from the newsletter list?`)) return;
    if (await call(`/api/admin/subscribers/${s.id}`, { method: 'DELETE' })) {
      toast('Subscriber removed');
      void load();
    }
  };

  const shown = rows?.filter((r) => r.email.includes(q.toLowerCase())) ?? null;

  return (
    <>
      <PageHeader
        title="Newsletter"
        description={rows ? `${rows.length} subscribers from the footer signup form.` : undefined}
        actions={
          <a href="/api/admin/subscribers?format=csv" className={a.btnGold}>
            Export CSV
          </a>
        }
      />
      <div className={a.filters}>
        <SearchInput placeholder="Filter by email" value={q} onChange={setQ} />
      </div>
      <div className={a.tableWrap}>
        {shown === null ? (
          <Loading />
        ) : shown.length === 0 ? (
          <EmptyState icon="send" title={q ? 'No matching subscribers' : 'No subscribers yet'} text="People who sign up in the footer newsletter form appear here." />
        ) : (
          <table className={`${a.table} stack-table`}>
            <thead>
              <tr>
                <th>Email</th>
                <th>Subscribed</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td>
                    <div className={a.person}>
                      <Avatar name={s.email} size={30} />
                      {s.email}
                    </div>
                  </td>
                  <td>{new Date(s.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td style={{ textAlign: 'end' }}>
                    <button className={a.btnDanger} onClick={() => remove(s)}>
                      Remove
                    </button>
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
