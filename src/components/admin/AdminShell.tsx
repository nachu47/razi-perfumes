'use client';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import logo from '@/assets/logo-gold.png';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import a from './admin.module.css';
import { Icon, type IconName } from './icons';

type ToastFn = (message: string, kind?: 'success' | 'error') => void;
const ToastContext = createContext<ToastFn>(() => {});
export const useAdminToast = () => useContext(ToastContext);

type NavLink = { href: string; label: string; icon: IconName; badge?: 'messages' | 'reviews' | 'enquiries' };
const NAV: { group: string; links: NavLink[] }[] = [
  { group: 'Overview', links: [{ href: '/admin', label: 'Dashboard', icon: 'dashboard' }] },
  {
    group: 'Sales',
    links: [
      { href: '/admin/orders', label: 'Orders', icon: 'orders' },
      { href: '/admin/enquiries', label: 'WhatsApp enquiries', icon: 'chat', badge: 'enquiries' },
      { href: '/admin/customers', label: 'Customers', icon: 'users' },
      { href: '/admin/reminders', label: 'Wishlist & cart reminders', icon: 'bell' },
      { href: '/admin/resources/coupons', label: 'Coupons', icon: 'tag' },
    ],
  },
  {
    group: 'Catalog',
    links: [
      { href: '/admin/products', label: 'Products', icon: 'box' },
      { href: '/admin/resources/collections', label: 'Collections', icon: 'layers' },
      { href: '/admin/reviews', label: 'Reviews', icon: 'star', badge: 'reviews' },
    ],
  },
  {
    group: 'Store settings',
    links: [
      { href: '/admin/resources/shipping', label: 'Shipping rates', icon: 'truck' },
      { href: '/admin/resources/currencies', label: 'Currency rates', icon: 'currency' },
      { href: '/admin/settings', label: 'WhatsApp & payments', icon: 'sliders' },
    ],
  },
  {
    group: 'Content',
    links: [
      { href: '/admin/resources/hero-slides', label: 'Hero slides', icon: 'image' },
      { href: '/admin/resources/pages', label: 'Content pages', icon: 'file' },
      { href: '/admin/resources/locations', label: 'Store locations', icon: 'pin' },
    ],
  },
  {
    group: 'Engagement',
    links: [
      { href: '/admin/messages', label: 'Messages', icon: 'mail', badge: 'messages' },
      { href: '/admin/subscribers', label: 'Newsletter', icon: 'send' },
    ],
  },
];

export default function AdminShell({ children, user, counts }: { children: ReactNode; user: { name?: string | null; email?: string | null }; counts: { messages: number; reviews: number; enquiries: number } }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState<{ id: number; message: string; kind: string }[]>([]);
  const idRef = useRef(0);

  const toast = useCallback<ToastFn>((message, kind = 'success') => {
    const id = ++idRef.current;
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  const isActive = (href: string) => (href === '/admin' ? pathname === '/admin' : pathname.startsWith(href));
  const current = NAV.flatMap((g) => g.links).find((l) => isActive(l.href));
  const displayName = user.name || user.email || 'Admin';

  return (
    <ToastContext.Provider value={toast}>
      <div className={a.shell}>
        {open && <div className={`${a.backdrop} ${a.noPrint}`} onClick={() => setOpen(false)} aria-hidden="true" />}
        <aside className={`${a.sidebar} ${open ? a.sidebarOpen : ''}`}>
          <Link href="/admin" className={a.brand} onClick={() => setOpen(false)}>
            <Image src={logo} alt="Razi Perfumes" className={a.brandLogo} priority />
            <small>Admin panel</small>
          </Link>
          <nav className={a.nav}>
            {NAV.map((g) => (
              <div key={g.group}>
                <div className={a.navGroup}>{g.group}</div>
                {g.links.map((l) => (
                  <Link key={l.href} href={l.href} className={`${a.navLink} ${isActive(l.href) ? a.navActive : ''}`} onClick={() => setOpen(false)}>
                    <Icon name={l.icon} size={17} className={a.navIcon} />
                    <span className={a.navLabel}>{l.label}</span>
                    {l.badge && counts[l.badge] > 0 && <span className={a.badge}>{counts[l.badge]}</span>}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <div className={a.userCard}>
            <span className={a.avatar}>{displayName.charAt(0).toUpperCase()}</span>
            <span className={a.userInfo}>
              <strong>{user.name || 'Admin'}</strong>
              <small>{user.email}</small>
            </span>
            <button className={a.iconBtn} onClick={() => signOut({ redirectTo: '/' })} title="Sign out" aria-label="Sign out">
              <Icon name="logout" size={17} />
            </button>
          </div>
        </aside>

        <div className={a.main}>
          <header className={`${a.header} ${a.noPrint}`}>
            <button className={`${a.iconBtn} ${a.menuToggle}`} onClick={() => setOpen(!open)} aria-label="Open menu">
              <Icon name="menu" size={20} />
            </button>
            <div className={a.crumb}>
              <span>Admin</span>
              {current && current.href !== '/admin' && (
                <>
                  <span className={a.crumbSep}>/</span>
                  <strong>{current.label}</strong>
                </>
              )}
            </div>
            <a href="/" className={a.headerLink} target="_blank" rel="noopener">
              <Icon name="external" size={15} />
              <span>View store</span>
            </a>
          </header>
          <div className={a.content}>{children}</div>
        </div>
      </div>
      <div className={a.toastStack} role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`${a.toast} ${t.kind === 'error' ? a.toastError : ''}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
