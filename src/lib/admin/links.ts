// Storefront pages offered by the admin link picker (client + server safe).
export interface LinkOption {
  href: string;
  label: string;
  group: 'Page' | 'Collection' | 'Product';
  image?: string | null;
  inactive?: boolean;
}

export const STATIC_LINKS: LinkOption[] = [
  { href: '/', label: 'Home', group: 'Page' },
  { href: '/shop', label: 'Shop (all products)', group: 'Page' },
  { href: '/shop?sort=best-selling', label: 'Shop: best sellers', group: 'Page' },
  { href: '/shop?sort=newest', label: 'Shop: new arrivals', group: 'Page' },
  { href: '/about', label: 'About', group: 'Page' },
  { href: '/our-story', label: 'Our story', group: 'Page' },
  { href: '/locations', label: 'Locations', group: 'Page' },
  { href: '/contact', label: 'Contact', group: 'Page' },
  { href: '/shipping-policy', label: 'Shipping policy', group: 'Page' },
  { href: '/return-policy', label: 'Return policy', group: 'Page' },
  { href: '/privacy-policy', label: 'Privacy policy', group: 'Page' },
  { href: '/terms', label: 'Terms', group: 'Page' },
];
