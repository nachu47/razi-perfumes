import Link from 'next/link';
import type { Metadata } from 'next';
import { prisma } from '@/lib/prisma';
import a from '@/components/admin/admin.module.css';
import { formatMoney, toNum } from '@/lib/money';
import { Icon } from '@/components/admin/icons';
import { EmptyState, Stat } from '@/components/admin/blocks';
import TopProductsChart, { type TopProduct } from '@/components/admin/TopProductsChart';

export const metadata: Metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

const kd = (n: number) => formatMoney(n, 'KWD');

// Orders that count as revenue: paid online, or confirmed COD that isn't cancelled/refunded
const revenueWhere = {
  orderStatus: { not: 'CANCELLED' as const },
  paymentStatus: { not: 'REFUNDED' as const },
  OR: [{ paymentStatus: 'PAID' as const }, { paymentMethod: 'COD' as const, stockDeducted: true }],
};

function chip(status: string) {
  const cls = ['DELIVERED', 'PAID', 'CONFIRMED'].includes(status) ? a.chipGreen : ['CANCELLED', 'FAILED', 'REFUNDED'].includes(status) ? a.chipRed : ['SHIPPED', 'PROCESSING'].includes(status) ? a.chipBlue : a.chipGold;
  return <span className={`${a.chip} ${cls}`}>{status}</span>;
}

const RANGES = [
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
  { key: '90', label: '90 days', days: 90 },
  { key: 'all', label: 'All time', days: 0 },
] as const;

/** Units and KWD revenue per product from counted (paid / confirmed COD) orders. */
async function bestSellers(since: Date | null): Promise<TopProduct[]> {
  const orders = await prisma.order.findMany({
    where: { ...revenueWhere, ...(since ? { createdAt: { gte: since } } : {}) },
    select: {
      exchangeRate: true,
      items: { select: { productId: true, name: true, image: true, quantity: true, unitPrice: true, product: { select: { nameEn: true, images: true } } } },
    },
  });
  const map = new Map<string, TopProduct & { orderSet: Set<number> }>();
  orders.forEach((o, oi) => {
    const rate = toNum(o.exchangeRate) || 1;
    for (const i of o.items) {
      if (!i.productId) continue;
      const row = map.get(i.productId) ?? {
        productId: i.productId,
        name: i.product?.nameEn ?? i.name,
        image: i.product?.images[0] ?? i.image,
        units: 0,
        revenueKWD: 0,
        orders: 0,
        orderSet: new Set<number>(),
      };
      row.units += i.quantity;
      row.revenueKWD += (toNum(i.unitPrice) * i.quantity) / rate;
      row.orderSet.add(oi);
      map.set(i.productId, row);
    }
  });
  return [...map.values()].map(({ orderSet, ...r }) => ({ ...r, orders: orderSet.size, revenueKWD: Math.round(r.revenueKWD * 1000) / 1000 }));
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ top?: string }> }) {
  const { top } = await searchParams;
  const range = RANGES.find((r) => r.key === top) ?? RANGES[1];
  const now = new Date();
  // Day buckets use UTC dates so the chart is stable regardless of server timezone
  const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const since30 = new Date(startOfToday.getTime() - 29 * 86400_000);

  const [allTime, today, last30, pendingCount, lowStock, recent, customers] = await Promise.all([
    prisma.order.aggregate({ where: revenueWhere, _sum: { totalKWD: true }, _count: true }),
    prisma.order.aggregate({ where: { createdAt: { gte: startOfToday } }, _count: true, _sum: { totalKWD: true } }),
    prisma.order.findMany({ where: { ...revenueWhere, createdAt: { gte: since30 } }, select: { createdAt: true, totalKWD: true } }),
    prisma.order.count({ where: { orderStatus: { in: ['PENDING', 'CONFIRMED', 'PROCESSING'] } } }),
    prisma.productVariant.findMany({
      where: { stock: { lte: 5 } },
      include: { product: { select: { id: true, nameEn: true } } },
      orderBy: { stock: 'asc' },
      take: 10,
    }),
    prisma.order.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
  ]);
  const [enquiries, newEnquiries] = await Promise.all([
    prisma.enquiry.findMany({ orderBy: { createdAt: 'desc' }, take: 6, include: { user: { select: { id: true, name: true, email: true } } } }),
    prisma.enquiry.count({ where: { status: 'NEW' } }),
  ]);

  // Revenue per day for the chart (KWD)
  const days = Array.from({ length: 30 }, (_, i) => {
    const d = new Date(since30.getTime() + i * 86400_000);
    return { key: d.toISOString().slice(0, 10), label: d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }), total: 0 };
  });
  for (const o of last30) {
    const day = days.find((d) => d.key === o.createdAt.toISOString().slice(0, 10));
    if (day) day.total += toNum(o.totalKWD);
  }
  const max = Math.max(1, ...days.map((d) => d.total));
  const revenue30 = days.reduce((s, d) => s + d.total, 0);

  const sellers = await bestSellers(range.days ? new Date(startOfToday.getTime() - (range.days - 1) * 86400_000) : null);

  const W = 900;
  const H = 200;
  const bw = W / days.length;

  return (
    <>
      <div className={a.topbar}>
        <div>
          <h1 className={a.h1}>Dashboard</h1>
          <p className={a.desc}>
            {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · All amounts in KWD
          </p>
        </div>
        <Link href="/admin/products/new" className={a.btnGold}>
          + Add product
        </Link>
      </div>

      <div className={a.grid4}>
        <Stat icon="trend" label="Total sales" value={kd(toNum(allTime._sum.totalKWD))} sub={`${allTime._count} orders all time`} />
        <Stat icon="clock" label="Orders today" value={today._count} sub={kd(toNum(today._sum.totalKWD))} />
        <Stat icon="calendar" label="Last 30 days" value={kd(revenue30)} sub={`${last30.length} orders`} />
        <Stat icon="box" label="To fulfil" value={pendingCount} sub={`${customers} customers · ${newEnquiries} new enquiries`} />
      </div>

      <div className={a.panel}>
        <div className={a.panelTitle}>
          Revenue — last 30 days <span className={a.muted}>Paid + confirmed cash-on-delivery</span>
        </div>
        <div className={a.chartWrap}>
        {revenue30 === 0 && (
          <div className={a.chartEmpty}>
            <span className={a.emptyIcon}>
              <Icon name="chart" size={22} />
            </span>
            <strong>No sales yet</strong>
            <span>Your daily revenue will appear here once orders come in.</span>
          </div>
        )}
        <svg viewBox={`0 0 ${W} ${H + 24}`} className={a.chart} role="img" aria-label="Daily revenue bar chart">
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <line key={f} x1={0} x2={W} y1={H - H * f} y2={H - H * f} stroke="var(--light-gray)" strokeDasharray="3 4" />
          ))}
          {days.map((d, i) => {
            const h = (d.total / max) * (H - 10);
            return (
              <g key={d.key}>
                <rect x={i * bw + 3} y={H - h} width={bw - 6} height={Math.max(h, d.total > 0 ? 2 : 0)} rx={3} fill="var(--gold)">
                  <title>{`${d.label}: ${kd(d.total)}`}</title>
                </rect>
                {i % 5 === 0 && (
                  <text x={i * bw + bw / 2} y={H + 16} fontSize="10" textAnchor="middle" fill="var(--mid-gray)">
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
          {revenue30 > 0 && (
            <text x={4} y={12} fontSize="10" fill="var(--mid-gray)">
              {kd(max)}
            </text>
          )}
        </svg>
        </div>
      </div>

      <div className={a.panel} id="best-sellers">
        <div className={a.panelTitle}>
          <span>
            Best-selling products <span className={a.muted}>· {range.label === 'All time' ? 'all time' : `last ${range.label}`}</span>
          </span>
          <nav className={a.rangeTabs} aria-label="Time range">
            {RANGES.map((r) => (
              <Link key={r.key} href={`/admin?top=${r.key}#best-sellers`} scroll={false} className={`${a.tab} ${r.key === range.key ? a.tabActive : ''}`} aria-current={r.key === range.key ? 'page' : undefined}>
                {r.label}
              </Link>
            ))}
          </nav>
        </div>
        {sellers.length === 0 ? (
          <EmptyState icon="chart" title="No sales in this period" text="Products appear here, ranked, as soon as paid or confirmed orders come in." />
        ) : (
          <TopProductsChart rows={sellers} />
        )}
      </div>

      <div className={a.cols2}>
        <div className={a.panel}>
          <div className={a.panelTitle}>
            Recent orders <Link href="/admin/orders" className={a.link}>View all →</Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState icon="orders" title="No orders yet" text="New orders will show up here as soon as customers buy." />
          ) : (
            <div className={a.tableWrap} style={{ border: 'none' }}>
              <table className={a.table}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/admin/orders/${o.id}`} className={a.link}>
                          {o.orderNumber}
                        </Link>
                        <div className={a.muted}>{o.createdAt.toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</div>
                      </td>
                      <td>{o.email}</td>
                      <td>{chip(o.orderStatus)}</td>
                      <td>
                        {chip(o.paymentStatus)} <span className={a.muted}>{o.paymentMethod}</span>
                      </td>
                      <td>{formatMoney(toNum(o.total), o.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={a.panel}>
          <div className={a.panelTitle}>
            Low stock <Link href="/admin/products?status=low-stock" className={a.link}>Manage →</Link>
          </div>
          {lowStock.length === 0 ? (
            <EmptyState icon="check" title="Stock looks good" text="Every product has more than 5 in stock." />
          ) : (
            <table className={a.table}>
              <tbody>
                {lowStock.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <Link href={`/admin/products/${v.product.id}`} className={a.link}>
                        {v.product.nameEn}
                      </Link>
                      <div className={a.muted}>{v.label}</div>
                    </td>
                    <td style={{ textAlign: 'end' }}>
                      <span className={`${a.chip} ${v.stock === 0 ? a.chipRed : a.chipGold}`}>{v.stock === 0 ? 'OUT' : `${v.stock} left`}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className={a.panel}>
        <div className={a.panelTitle}>
          Latest WhatsApp enquiries <Link href="/admin/enquiries" className={a.link}>View all →</Link>
        </div>
        {enquiries.length === 0 ? (
          <EmptyState icon="chat" title="No enquiries yet" text="When customers ask about a product on WhatsApp, it appears here." />
        ) : (
          <table className={a.table}>
            <tbody>
              {enquiries.map((e) => (
                <tr key={e.id}>
                  <td>
                    <strong>{e.productName}</strong> {e.variantLabel && <span className={a.muted}>({e.variantLabel})</span>}
                  </td>
                  <td>
                    {e.user ? (
                      <Link href={`/admin/customers/${e.user.id}`} className={a.link}>
                        {e.user.name || e.user.email}
                      </Link>
                    ) : (
                      <span className={a.chip}>GUEST</span>
                    )}
                  </td>
                  <td className={a.muted}>{e.createdAt.toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' })}</td>
                  <td style={{ textAlign: 'end' }}>{chip(e.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
