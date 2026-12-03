'use client';
import { useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import a from './admin.module.css';
import { useAdminToast } from './AdminShell';
import { Icon } from './icons';

export function PageHeader({ title, description, actions, back, lead }: { title: string; description?: ReactNode; actions?: ReactNode; back?: { href: string; label: string }; lead?: ReactNode }) {
  return (
    <>
      {back && (
        <Link href={back.href} className={a.backLink}>
          <span className={a.backArrow}>
            <Icon name="arrow" size={14} />
          </span>
          {back.label}
        </Link>
      )}
      <div className={a.topbar}>
        <div className={a.topbarMain}>
          {lead}
          <div>
            <h1 className={a.h1}>{title}</h1>
            {description && <p className={a.desc}>{description}</p>}
          </div>
        </div>
        {actions && <div className={a.actions}>{actions}</div>}
      </div>
    </>
  );
}

/** Search box with a leading icon. */
export function SearchInput({ value, onChange, placeholder = 'Search…' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className={a.search}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input className={a.input} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </label>
  );
}

/** Segmented control for a small set of status filters. */
export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className={a.tabs} role="tablist">
      {options.map((o) => (
        <button key={o.value || 'all'} type="button" role="tab" aria-selected={value === o.value} className={`${a.tab} ${value === o.value ? a.tabActive : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** On/off toggle (a styled checkbox). */
export function Switch({ checked, onChange, label, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; ariaLabel?: string }) {
  return (
    <label className={a.switchLabel}>
      <input type="checkbox" className={a.switch} checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={ariaLabel} />
      {label && <span>{label}</span>}
    </label>
  );
}

export function statusChipClass(status: string) {
  return ['DELIVERED', 'PAID', 'CONFIRMED', 'ACTIVE', 'APPROVED'].includes(status)
    ? a.chipGreen
    : ['CANCELLED', 'FAILED', 'REFUNDED', 'INACTIVE'].includes(status)
      ? a.chipRed
      : ['SHIPPED', 'PROCESSING'].includes(status)
        ? a.chipBlue
        : a.chipGold;
}

export function StatusChip({ status }: { status: string }) {
  return <span className={`${a.chip} ${statusChipClass(status)}`}>{status.replace(/_/g, ' ')}</span>;
}

export function kd(n: number) {
  return `${n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KD`;
}

/** Upload one or more images to /api/admin/upload and report their URLs. */
export function ImageUploader({ onUploaded, folder = 'products', multiple = true, label = '+ Upload image' }: { onUploaded: (urls: string[]) => void; folder?: string; multiple?: boolean; label?: string }) {
  const toast = useAdminToast();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const urls: string[] = [];
    for (const file of Array.from(files)) {
      // The live server rejects uploads over ~4.5 MB before they reach our code.
      if (file.size > 4.4 * 1024 * 1024) {
        toast(`${file.name} is too large (max 4 MB) — please compress it first`, 'error');
        continue;
      }
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', folder);
      const res = await fetch('/api/admin/upload', { method: 'POST', body: fd });
      const json = await res.json().catch(() => null);
      if (json?.ok) urls.push(json.data.url);
      else toast(json?.error || `Upload failed: ${file.name}`, 'error');
    }
    setBusy(false);
    if (ref.current) ref.current.value = '';
    if (urls.length) onUploaded(urls);
  };
  return (
    <label className={a.uploadTile} aria-busy={busy}>
      {!busy && <Icon name="image" size={20} />}
      <span>{busy ? 'Uploading…' : label}</span>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={multiple} hidden onChange={(e) => upload(e.target.files)} />
    </label>
  );
}

/** Single image field: preview + upload + URL text input. */
export function ImageField({ value, onChange, folder }: { value: string; onChange: (v: string) => void; folder?: string }) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      {value ? (
        <div className={a.imageTile}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" />
          <button type="button" onClick={() => onChange('')} aria-label="Remove image">
            ✕
          </button>
        </div>
      ) : (
        <ImageUploader folder={folder} multiple={false} onUploaded={(u) => onChange(u[0])} />
      )}
      <input className={a.input} style={{ flex: 1 }} value={value} onChange={(e) => onChange(e.target.value)} placeholder="…or paste an image URL" />
    </div>
  );
}

/** Small helper for admin JSON calls that shows errors as toasts. */
export function useAdminApi() {
  const toast = useAdminToast();
  return async function call<T>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T | null> {
    const res = await fetch(url, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: opts.body ? { 'content-type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    });
    const json = await res.json().catch(() => null);
    if (!json?.ok) {
      toast(json?.error || `Request failed (${res.status})`, 'error');
      return null;
    }
    return json.data as T;
  };
}
