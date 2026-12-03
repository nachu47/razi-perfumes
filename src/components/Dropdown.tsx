'use client';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import styles from './Dropdown.module.css';

export interface DropdownOption {
  value: string;
  label: ReactNode;
  /** Plain-text version of the label, used for type-ahead when `label` isn't a string. */
  text?: string;
}

/**
 * Styled replacement for <select>: a button that opens a branded listbox.
 * `className` styles the trigger (so it can reuse each page's existing input look);
 * `variant="dark"` is for dark backgrounds (footer). Supports keyboard navigation,
 * type-ahead, click-outside, flipping upwards near the bottom of the viewport, and
 * native form validation via a hidden required input.
 */
export default function Dropdown({
  id,
  value,
  options,
  onChange,
  className,
  ariaLabel,
  variant = 'light',
  required,
  name,
  disabled,
  placeholder = '—',
}: {
  id?: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  className?: string;
  ariaLabel?: string;
  variant?: 'light' | 'dark';
  required?: boolean;
  name?: string;
  disabled?: boolean;
  placeholder?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const listId = useId();

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open]);

  // Keep the highlighted option scrolled into view.
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.children[active] as HTMLElement | undefined;
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openMenu = () => {
    if (disabled) return;
    const r = buttonRef.current?.getBoundingClientRect();
    if (r) {
      const below = window.innerHeight - r.bottom;
      setUp(below < 300 && r.top > below);
    }
    setActive(Math.max(0, selectedIndex));
    setOpen(true);
  };

  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    setOpen(false);
    buttonRef.current?.focus();
    if (o.value !== value) onChange(o.value);
  };

  const textOf = (o: DropdownOption) => (o.text ?? (typeof o.label === 'string' ? o.label : o.value)).toLowerCase();

  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive((i) => Math.min(options.length - 1, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        e.preventDefault();
        setActive(0);
        break;
      case 'End':
        e.preventDefault();
        setActive(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        choose(active);
        break;
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        if (e.key.length === 1) {
          const now = Date.now();
          typed.current.text = (now - typed.current.at > 700 ? '' : typed.current.text) + e.key.toLowerCase();
          typed.current.at = now;
          const i = options.findIndex((o) => textOf(o).startsWith(typed.current.text));
          if (i >= 0) setActive(i);
        }
    }
  };

  return (
    <div ref={rootRef} className={`${styles.root} ${variant === 'dark' ? styles.dark : ''}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        className={`${className ?? styles.trigger} ${styles.triggerLayout} ${open ? styles.triggerOpen : ''}`}
        style={{ backgroundImage: 'none' }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
      >
        <span className={styles.value}>{selected ? selected.label : placeholder}</span>
        <svg className={styles.chevron} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {required && (
        // Lets native form validation catch an empty required dropdown.
        <input className={styles.hiddenInput} tabIndex={-1} aria-hidden="true" required name={name} value={value} onChange={() => {}} onFocus={() => buttonRef.current?.focus()} />
      )}

      {open && (
        <ul ref={listRef} id={listId} role="listbox" aria-activedescendant={`${listId}-${active}`} className={`${styles.menu} ${up ? styles.menuUp : ''}`}>
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o.value === value}
              className={`${styles.option} ${i === active ? styles.optionActive : ''} ${o.value === value ? styles.optionSelected : ''}`}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              <span className={styles.optionLabel}>{o.label}</span>
              {o.value === value && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
