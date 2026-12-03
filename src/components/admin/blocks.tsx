// Presentational admin blocks with no client state, usable from server and client pages.
import type { ReactNode } from 'react';
import a from './admin.module.css';
import { Icon, type IconName } from './icons';

export function EmptyState({ icon = 'inbox', title, text, action }: { icon?: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className={a.emptyState}>
      <span className={a.emptyIcon}>
        <Icon name={icon} size={22} />
      </span>
      <strong>{title}</strong>
      {text && <span>{text}</span>}
      {action && <div style={{ marginTop: 12 }}>{action}</div>}
    </div>
  );
}

export function Stat({ icon, label, value, sub }: { icon: IconName; label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className={a.stat}>
      <div className={a.statIcon}>
        <Icon name={icon} size={20} />
      </div>
      <div className={a.statLabel}>{label}</div>
      <div className={a.statValue}>{value}</div>
      {sub && <div className={a.muted}>{sub}</div>}
    </div>
  );
}

export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const initials = name
    .replace(/@.*/, '')
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <span className={a.avatarSm} style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">
      {initials || '?'}
    </span>
  );
}

export function Loading() {
  return (
    <div className={a.loading} role="status" aria-label="Loading">
      <span />
      <span />
      <span />
    </div>
  );
}
