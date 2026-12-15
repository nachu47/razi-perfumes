'use client';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { LinkOption } from '@/lib/admin/links';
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

// The live server rejects request bodies over ~4.5 MB before they reach our code.
const UPLOAD_LIMIT = 4 * 1024 * 1024;
const SHRINK_ABOVE = 1.5 * 1024 * 1024;
const MAX_SIDE = 2560;

/**
 * Downsizes and re-encodes a large image in the browser (WebP, alpha kept) so it
 * fits under the upload limit. Small files are returned untouched.
 */
async function shrinkImage(file: File): Promise<File> {
  if (file.size <= SHRINK_ABOVE) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file; // the browser can't decode it; let the server decide
  }
  let scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  let quality = 0.86;
  for (let attempt = 0; attempt < 6; attempt++) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality));
    if (blob && blob.type === 'image/webp' && blob.size <= UPLOAD_LIMIT) {
      bitmap.close();
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
    }
    quality = Math.max(0.6, quality - 0.08);
    scale *= 0.85;
  }
  bitmap.close();
  return file;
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
    for (const original of Array.from(files)) {
      const file = await shrinkImage(original);
      if (file.size > UPLOAD_LIMIT) {
        toast(`${original.name} is too large to upload (max 4 MB) — please compress it first`, 'error');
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
    <label
      className={a.uploadTile}
      aria-busy={busy}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          ref.current?.click();
        }
      }}
    >
      {!busy && <Icon name="image" size={20} />}
      <span>{busy ? 'Uploading…' : label}</span>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple={multiple} hidden onChange={(e) => upload(e.target.files)} />
    </label>
  );
}

/** Single image field: preview + upload + URL text input. */
export function ImageField({
  value,
  onChange,
  folder,
  id,
  onUpload,
}: {
  value: string;
  onChange: (v: string) => void;
  folder?: string;
  id?: string;
  /** Told about every file uploaded here, so unsaved uploads can be cleaned up. */
  onUpload?: (url: string) => void;
}) {
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      {value ? (
        <div className={a.imageTile}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Selected image" />
          <button type="button" onClick={() => onChange('')} aria-label="Remove image">
            ✕
          </button>
        </div>
      ) : (
        <ImageUploader
          folder={folder}
          multiple={false}
          onUploaded={(u) => {
            onUpload?.(u[0]!);
            onChange(u[0]!);
          }}
        />
      )}
      <input id={id} className={a.input} style={{ flex: 1 }} value={value} onChange={(e) => onChange(e.target.value)} placeholder="…or paste an image URL" />
    </div>
  );
}

/** Deletes images that were uploaded in a form but never saved (best effort, no errors shown). */
export function discardUploads(urls: string[]) {
  if (!urls.length) return;
  void fetch('/api/admin/upload', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ urls }),
  }).catch(() => {});
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible admin dialog: Escape and a backdrop click close it, focus moves inside and
 * stays there (Tab cycles), and returns to the opening button afterwards.
 */
export function Modal({
  title,
  onClose,
  children,
  maxWidth,
  onSubmit,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: number;
  onSubmit?: (e: FormEvent) => void;
}) {
  const ref = useRef<HTMLDivElement & HTMLFormElement>(null);
  const titleId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const box = ref.current;
    const first = box?.querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled]), textarea, select, ' + FOCUSABLE);
    (first ?? box)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
      } else if (e.key === 'Tab' && box) {
        const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
        if (!items.length) return;
        const head = items[0]!;
        const tail = items[items.length - 1]!;
        if (e.shiftKey && (document.activeElement === head || !box.contains(document.activeElement))) {
          e.preventDefault();
          tail.focus();
        } else if (!e.shiftKey && (document.activeElement === tail || !box.contains(document.activeElement))) {
          e.preventDefault();
          head.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      opener?.focus?.();
    };
  }, []);

  const Box = onSubmit ? 'form' : 'div';
  return (
    <div className={a.modalBackdrop} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <Box
        ref={ref}
        className={a.modal}
        style={maxWidth ? { maxWidth } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onSubmit={onSubmit}
      >
        <h2 className={a.modalTitle} id={titleId}>
          {title}
        </h2>
        {children}
      </Box>
    </div>
  );
}

let linkCache: Promise<LinkOption[]> | null = null;
function loadLinks() {
  linkCache ??= fetch('/api/admin/links')
    .then((r) => r.json())
    .then((j) => (j?.ok ? (j.data as LinkOption[]) : []))
    .catch(() => {
      linkCache = null;
      return [];
    });
  return linkCache;
}

/** Storefront link field: type to search pages, collections and products, or paste a URL. */
export function LinkField({ value, onChange, required, id }: { value: string; onChange: (v: string) => void; required?: boolean; id?: string }) {
  const [links, setLinks] = useState<LinkOption[] | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  const ensure = () => {
    if (!links) void loadLinks().then(setLinks);
  };
  useEffect(() => {
    if (value) ensure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const needle = q.trim().toLowerCase();
  const matches = (links ?? [])
    .filter((l) => !needle || l.label.toLowerCase().includes(needle) || l.href.toLowerCase().includes(needle))
    .slice(0, 40);
  const selected = links?.find((l) => l.href === value);
  const path = value.split(/[?#]/)[0];
  const unknown =
    links && value.startsWith('/') && !selected && !links.some((l) => l.href.split(/[?#]/)[0] === path);

  const pick = (l: LinkOption) => {
    onChange(l.href);
    setQ('');
    setOpen(false);
  };

  return (
    <div className={a.linkField}>
      <input
        id={id}
        className={a.input}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={open ? q : value}
        placeholder={open ? 'Search products, collections or pages…' : 'Search, or paste a link like /shop'}
        required={required && !value}
        onFocus={() => {
          ensure();
          setQ('');
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => {
          // Typed text that wasn't picked from the list is kept as a custom link.
          if (q.trim()) onChange(q.trim());
          setOpen(false);
        }}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((i) => Math.min(i + 1, matches.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            if (matches[active]) pick(matches[active]);
            else if (q.trim()) {
              onChange(q.trim());
              setOpen(false);
            }
          } else if (e.key === 'Escape') {
            e.stopPropagation();
            setQ('');
            setOpen(false);
          }
        }}
      />
      {open && (
        <ul id={listId} role="listbox" className={a.linkList}>
          {links === null ? (
            <li className={a.linkEmpty}>Loading…</li>
          ) : matches.length === 0 ? (
            <li className={a.linkEmpty}>{q.trim() ? `Nothing found. Press Enter to use “${q.trim()}” as the link.` : 'Nothing to link to yet'}</li>
          ) : (
            matches.map((l, i) => (
              <li
                key={l.href}
                role="option"
                aria-selected={i === active}
                className={`${a.linkOption} ${i === active ? a.linkOptionActive : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(l);
                }}
                onMouseEnter={() => setActive(i)}
              >
                {l.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={l.image} alt="" />
                ) : (
                  <span className={a.linkIcon}>
                    <Icon name={l.group === 'Product' ? 'image' : 'file'} size={14} />
                  </span>
                )}
                <span className={a.linkText}>
                  <strong>{l.label}</strong>
                  <small>{l.href}</small>
                </span>
                <span className={a.linkGroup}>{l.inactive ? `${l.group} · hidden` : l.group}</span>
              </li>
            ))
          )}
        </ul>
      )}
      {!open && selected && (
        <span className={a.help}>
          Links to {selected.group.toLowerCase()}: {selected.label}
          {selected.inactive ? ' (currently hidden from the shop)' : ''}
        </span>
      )}
      {!open && unknown && <span className={a.linkWarn}>No product, collection or page has this address, so visitors may see “page not found”.</span>}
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
