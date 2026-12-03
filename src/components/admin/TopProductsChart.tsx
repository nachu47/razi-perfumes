'use client';
import { useState } from 'react';
import Link from 'next/link';
import a from './admin.module.css';
import { Tabs } from './ui';

export interface TopProduct {
  productId: string;
  name: string;
  image: string | null;
  units: number;
  revenueKWD: number;
  orders: number;
}

const kd = (n: number) => `${n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KD`;

/**
 * Ranked horizontal bars: one hue (gold-dark, passes 3:1 on white), sorted by the
 * chosen measure, value at the bar end, full details on hover/focus.
 */
export default function TopProductsChart({ rows }: { rows: TopProduct[] }) {
  const [metric, setMetric] = useState<'units' | 'revenue'>('units');
  const [hover, setHover] = useState<string | null>(null);
  const value = (r: TopProduct) => (metric === 'units' ? r.units : r.revenueKWD);
  const sorted = [...rows].sort((x, y) => value(y) - value(x)).slice(0, 8);
  const max = Math.max(...sorted.map(value), 0) || 1;
  const total = rows.reduce((s, r) => s + value(r), 0) || 1;

  return (
    <>
      <div style={{ marginBottom: 16 }}>
        <Tabs
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'units', label: 'Units sold' },
            { value: 'revenue', label: 'Revenue' },
          ]}
        />
      </div>
      <ol className={a.rankList} aria-label={`Best-selling products by ${metric === 'units' ? 'units sold' : 'revenue'}`}>
        {sorted.map((r, i) => {
          const v = value(r);
          const share = Math.round((v / total) * 100);
          return (
            <li
              key={r.productId}
              className={`${a.rankRow} ${hover === r.productId ? a.rankRowHover : ''}`}
              onMouseEnter={() => setHover(r.productId)}
              onMouseLeave={() => setHover(null)}
            >
              <span className={a.rankNum}>{i + 1}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {r.image ? <img src={r.image} alt="" className={a.rankImg} /> : <span className={a.rankImg} />}
              <Link href={`/admin/products/${r.productId}`} className={a.rankName} onFocus={() => setHover(r.productId)} onBlur={() => setHover(null)}>
                {r.name}
              </Link>
              <div className={a.rankTrack}>
                <div className={a.rankBar} style={{ width: `${Math.max(2, (v / max) * 100)}%` }} />
              </div>
              <span className={a.rankValue}>{metric === 'units' ? `${v} sold` : kd(v)}</span>
              {hover === r.productId && (
                <div className={a.rankTip} role="tooltip">
                  <strong>{r.name}</strong>
                  <span>
                    {r.units} unit{r.units === 1 ? '' : 's'} · {r.orders} order{r.orders === 1 ? '' : 's'}
                  </span>
                  <span>{kd(r.revenueKWD)} revenue</span>
                  <span>{share}% of {metric === 'units' ? 'units' : 'revenue'} in this period</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
