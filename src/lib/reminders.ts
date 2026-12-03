import 'server-only';
import { prisma } from './prisma';
import { absoluteUrl } from './site';

export type ReminderKind = 'WISHLIST' | 'CART';
export type ReminderChannel = 'WHATSAPP' | 'EMAIL';

export interface ReminderProduct {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  /** Units left (sum of variants for wishlist items, the chosen variant for cart items). */
  stock: number;
  label?: string;
  quantity?: number;
  addedAt: string;
}

export interface ReminderRow {
  user: { id: string; name: string | null; email: string; phone: string | null; lastLoginAt: string | null };
  products: ReminderProduct[];
  /** Most recent item added / cart change. */
  activityAt: string;
  lastReminder: { channel: string; createdAt: string } | null;
  reminderCount: number;
}

/** Products at or below this stock get an "only N left" nudge. */
export const LOW_STOCK = 5;

/** Signed-in customers with something in their wishlist or cart, newest activity first. */
export async function listReminderCandidates(kind: ReminderKind, q?: string): Promise<ReminderRow[]> {
  const userFilter = q
    ? { OR: [{ name: { contains: q, mode: 'insensitive' as const } }, { email: { contains: q, mode: 'insensitive' as const } }, { phone: { contains: q } }] }
    : {};
  const userSelect = { id: true, name: true, email: true, phone: true, lastLoginAt: true } as const;

  let rows: Omit<ReminderRow, 'lastReminder' | 'reminderCount'>[];

  if (kind === 'WISHLIST') {
    const users = await prisma.user.findMany({
      where: { ...userFilter, wishlistItems: { some: { product: { isActive: true } } } },
      select: {
        ...userSelect,
        wishlistItems: {
          where: { product: { isActive: true } },
          orderBy: { createdAt: 'desc' },
          include: { product: { select: { id: true, slug: true, nameEn: true, images: true, variants: { select: { stock: true } } } } },
        },
      },
      take: 300,
    });
    rows = users.map(({ wishlistItems, ...u }) => ({
      user: { ...u, lastLoginAt: u.lastLoginAt?.toISOString() ?? null },
      products: wishlistItems.map((w) => ({
        id: w.product.id,
        slug: w.product.slug,
        name: w.product.nameEn,
        image: w.product.images[0] ?? null,
        stock: w.product.variants.reduce((n, v) => n + v.stock, 0),
        addedAt: w.createdAt.toISOString(),
      })),
      activityAt: wishlistItems[0]!.createdAt.toISOString(),
    }));
  } else {
    const carts = await prisma.cart.findMany({
      where: { user: userFilter, userId: { not: null }, items: { some: {} } },
      include: {
        user: { select: userSelect },
        items: {
          orderBy: { createdAt: 'desc' },
          include: { variant: { select: { label: true, stock: true, product: { select: { id: true, slug: true, nameEn: true, images: true, isActive: true } } } } },
        },
      },
      orderBy: { updatedAt: 'desc' },
      take: 300,
    });
    rows = carts
      .filter((c) => c.user)
      .map((c) => ({
        user: { ...c.user!, lastLoginAt: c.user!.lastLoginAt?.toISOString() ?? null },
        products: c.items
          .filter((i) => i.variant.product.isActive)
          .map((i) => ({
            id: i.variant.product.id,
            slug: i.variant.product.slug,
            name: i.variant.product.nameEn,
            image: i.variant.product.images[0] ?? null,
            stock: i.variant.stock,
            label: i.variant.label,
            quantity: i.quantity,
            addedAt: i.createdAt.toISOString(),
          })),
        activityAt: c.updatedAt.toISOString(),
      }))
      .filter((r) => r.products.length > 0);
  }

  // Attach reminder history for this kind in one query.
  const history = await prisma.reminder.findMany({
    where: { kind, userId: { in: rows.map((r) => r.user.id) } },
    select: { userId: true, channel: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
  });
  const byUser = new Map<string, typeof history>();
  for (const h of history) byUser.set(h.userId, [...(byUser.get(h.userId) ?? []), h]);

  return rows
    .map((r) => {
      const h = byUser.get(r.user.id) ?? [];
      return { ...r, lastReminder: h[0] ? { channel: h[0].channel, createdAt: h[0].createdAt.toISOString() } : null, reminderCount: h.length };
    })
    .sort((a, b) => b.activityAt.localeCompare(a.activityAt));
}

/** Joins names naturally: "A", "A and B", "A, B and 2 more". */
export function productList(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

/** Fills a template's {name} {products} {urgency} {link} placeholders for one customer. */
export function fillTemplate(template: string, kind: ReminderKind, row: Pick<ReminderRow, 'user' | 'products'>): string {
  const first = (row.user.name || '').trim().split(/\s+/)[0] || '';
  const firstName = first ? first.charAt(0).toUpperCase() + first.slice(1) : 'there';
  const low = row.products.filter((p) => p.stock > 0 && p.stock <= LOW_STOCK).sort((a, b) => a.stock - b.stock)[0];
  const urgency = low ? ` — hurry, only ${low.stock} left in stock!` : '.';
  const link =
    kind === 'CART' ? absoluteUrl('/cart', 'en') : row.products.length === 1 ? absoluteUrl(`/product/${row.products[0]!.slug}`, 'en') : absoluteUrl('/wishlist', 'en');
  return template
    .replaceAll('{name}', firstName)
    .replaceAll('{products}', productList(row.products.map((p) => p.name)))
    .replaceAll('{urgency}', urgency)
    .replaceAll('{link}', link);
}
