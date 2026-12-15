'use client';
import { useCallback, useEffect, useId, useRef, useState, type FormEvent } from 'react';
import a from './admin.module.css';
import { discardUploads, ImageField, LinkField, Modal, PageHeader, SearchInput, Switch, useAdminApi } from './ui';
import { EmptyState, Loading } from './blocks';
import Dropdown from '../Dropdown';
import { useAdminToast } from './AdminShell';
import { RESOURCES, type FieldDef } from '@/lib/admin/resources';

type Row = Record<string, unknown>;

/** Short text for a row (used as image alt text): its first non-empty text column. */
function rowTitle(row: Row, fields: FieldDef[]) {
  for (const f of fields) if (['text', 'slug'].includes(f.type) && typeof row[f.name] === 'string' && row[f.name]) return String(row[f.name]);
  return '';
}

function displayCell(f: FieldDef | undefined, key: string, v: unknown, alt: string) {
  if (v === null || v === undefined || v === '') return <span className={a.muted}>—</span>;
  if (typeof v === 'boolean') return <span className={`${a.chip} ${v ? a.chipGreen : a.chipRed}`}>{v ? 'Yes' : 'No'}</span>;
  if (f?.type === 'image' || key.startsWith('image')) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={String(v)} alt={alt} className={a.thumbWide} loading="lazy" decoding="async" />;
  }
  if (f?.type === 'datetime' || key === 'updatedAt' || key === 'createdAt') return new Date(String(v)).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const s = String(v);
  if (f?.type === 'url' || f?.type === 'link')
    return (
      <span className={a.cellLink} title={s}>
        {s}
      </span>
    );
  return (
    <span dir={f?.dir} lang={f?.dir === 'rtl' ? 'ar' : undefined}>
      {s.length > 60 ? `${s.slice(0, 60)}…` : s}
    </span>
  );
}

function toInputValue(f: FieldDef, v: unknown): string | boolean {
  if (f.type === 'bool') return Boolean(v);
  if (v === null || v === undefined) return '';
  if (f.type === 'datetime') {
    const d = new Date(String(v));
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  return String(v);
}

export default function ResourceManager({ resource }: { resource: string }) {
  const def = RESOURCES[resource];
  const call = useAdminApi();
  const toast = useAdminToast();
  const formId = useId();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; values: Record<string, string | boolean> } | null>(null);
  const [saving, setSaving] = useState(false);
  // Images uploaded while the form is open; any not saved are deleted when it closes.
  const uploads = useRef<string[]>([]);

  const load = useCallback(async () => {
    setRows((await call<Row[]>(`/api/admin/resources/${resource}${q ? `?q=${encodeURIComponent(q)}` : ''}`)) ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource, q]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  if (!def) return <EmptyState icon="file" title="Unknown section" />;
  const fieldsByName = Object.fromEntries(def.fields.map((f) => [f.name, f]));
  const fieldId = (name: string) => `${formId}-${name}`;

  const open = (state: NonNullable<typeof editing>) => {
    uploads.current = [];
    setEditing(state);
  };
  const openNew = () =>
    open({ id: null, values: Object.fromEntries(def.fields.map((f) => [f.name, f.type === 'bool' ? f.name === 'isActive' : f.type === 'int' ? '0' : ''])) });
  const openEdit = (row: Row) =>
    open({ id: String(row[def.idField]), values: Object.fromEntries(def.fields.map((f) => [f.name, toInputValue(f, row[f.name])])) });

  /** Closes the form; uploads not kept in `kept` are deleted from storage. */
  const close = (kept: (string | boolean)[] = []) => {
    discardUploads(uploads.current.filter((u) => !kept.includes(u)));
    uploads.current = [];
    setEditing(null);
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    // Fields without a native input (images) are checked here, with a clear message.
    const missing = def.fields.find((f) => f.required && f.type === 'image' && !String(editing.values[f.name] ?? '').trim());
    if (missing) {
      toast(`${missing.label} is required`, 'error');
      document.getElementById(fieldId(missing.name))?.focus();
      return;
    }
    setSaving(true);
    const body: Record<string, unknown> = {};
    for (const f of def.fields) {
      if (editing.id && f.readOnlyOnEdit) continue;
      const v = editing.values[f.name];
      body[f.name] = f.type === 'datetime' && v ? new Date(String(v)).toISOString() : v;
    }
    const res = await call(editing.id ? `/api/admin/resources/${resource}/${encodeURIComponent(editing.id)}` : `/api/admin/resources/${resource}`, {
      method: editing.id ? 'PUT' : 'POST',
      body,
    });
    setSaving(false);
    if (res) {
      toast(`${def.singular} saved`);
      close(Object.values(editing.values));
      void load();
    }
  };

  const remove = async (row: Row) => {
    if (!confirm(`Delete this ${def.singular.toLowerCase()}?`)) return;
    if (await call(`/api/admin/resources/${resource}/${encodeURIComponent(String(row[def.idField]))}`, { method: 'DELETE' })) {
      toast(`${def.singular} deleted`);
      void load();
    }
  };

  const input = (f: FieldDef) => {
    const v = editing!.values[f.name];
    const set = (val: string | boolean) => setEditing((cur) => (cur ? { ...cur, values: { ...cur.values, [f.name]: val } } : cur));
    const disabled = Boolean(editing!.id && f.readOnlyOnEdit);
    const id = fieldId(f.name);
    switch (f.type) {
      case 'bool':
        return <Switch checked={Boolean(v)} onChange={set} label={f.label} />;
      case 'select':
        return (
          <Dropdown
            className={a.select}
            ariaLabel={f.label}
            value={String(v)}
            onChange={set}
            required={f.required}
            disabled={disabled}
            options={[{ value: '', label: '— Select —' }, ...f.options!.map((o) => ({ value: o.value, label: o.label }))]}
          />
        );
      case 'textarea':
        return <textarea id={id} className={a.textarea} dir={f.dir} value={String(v)} onChange={(e) => set(e.target.value)} required={f.required} />;
      case 'longtext':
        return <textarea id={id} className={`${a.textarea} ${a.long}`} dir={f.dir} value={String(v)} onChange={(e) => set(e.target.value)} required={f.required} />;
      case 'image':
        return <ImageField id={id} value={String(v)} onChange={set} folder={resource} onUpload={(url) => uploads.current.push(url)} />;
      case 'link':
        return <LinkField id={id} value={String(v)} onChange={set} required={f.required} />;
      case 'datetime':
        return <input id={id} className={a.input} type="datetime-local" value={String(v)} onChange={(e) => set(e.target.value)} />;
      case 'int':
        return <input id={id} className={a.input} type="number" step={1} min={0} value={String(v)} onChange={(e) => set(e.target.value)} required={f.required} />;
      case 'decimal':
        return <input id={id} className={a.input} type="number" step="0.000001" min={0} value={String(v)} onChange={(e) => set(e.target.value)} required={f.required} />;
      default:
        return <input id={id} className={a.input} dir={f.dir} value={String(v)} onChange={(e) => set(e.target.value)} required={f.required} disabled={disabled} />;
    }
  };

  return (
    <>
      <PageHeader
        title={def.title}
        description={def.description}
        actions={
          def.canCreate !== false && (
            <button className={a.btnGold} onClick={openNew}>
              + New {def.singular.toLowerCase()}
            </button>
          )
        }
      />
      {def.searchable && (
        <div className={a.filters}>
          <SearchInput value={q} onChange={setQ} placeholder={`Search ${def.title.toLowerCase()}…`} />
        </div>
      )}
      <div className={a.tableWrap}>
        {rows === null ? (
          <Loading />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="inbox"
            title={q ? 'Nothing matches your search' : `No ${def.title.toLowerCase()} yet`}
            action={
              !q &&
              def.canCreate !== false && (
                <button className={a.btnGold} onClick={openNew}>
                  + New {def.singular.toLowerCase()}
                </button>
              )
            }
          />
        ) : (
          <table className={`${a.table} stack-table`}>
            <thead>
              <tr>
                {def.columns.map((c) => (
                  <th key={c}>{fieldsByName[c]?.label ?? c.replace(/([A-Z])/g, ' $1')}</th>
                ))}
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const title = rowTitle(row, def.fields);
                return (
                  <tr key={String(row[def.idField])}>
                    {def.columns.map((c) => {
                      const f = fieldsByName[c];
                      return (
                        <td key={c} dir={f?.dir} lang={f?.dir === 'rtl' ? 'ar' : undefined}>
                          {displayCell(f, c, row[c], title)}
                        </td>
                      );
                    })}
                    <td>
                      <div className={a.rowActions}>
                        <button className={a.btnGhost} onClick={() => openEdit(row)}>
                          Edit
                        </button>{' '}
                        {def.canDelete !== false && (
                          <button className={a.btnDanger} onClick={() => remove(row)}>
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <Modal title={editing.id ? `Edit ${def.singular.toLowerCase()}` : `New ${def.singular.toLowerCase()}`} onClose={() => close()} onSubmit={save}>
          <div className={a.form}>
            {def.fields.map((f) => (
              <div key={f.name} className={`${a.field} ${['longtext', 'textarea', 'image'].includes(f.type) ? a.full : ''}`}>
                {f.type !== 'bool' && (
                  <label className={a.label} htmlFor={fieldId(f.name)}>
                    {f.label}
                    {f.required ? ' *' : ''}
                  </label>
                )}
                {input(f)}
                {f.help && <span className={a.help}>{f.help}</span>}
              </div>
            ))}
          </div>
          <div className={a.formActions}>
            <button type="button" className={a.btnGhost} onClick={() => close()}>
              Cancel
            </button>
            <button className={a.btnGold} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
