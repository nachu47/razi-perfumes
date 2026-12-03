import 'server-only';
import { prisma } from './prisma';

/** A product a customer has received and can review (one entry per product). */
export interface ReviewablePurchase {
  productId: string;
  slug: string;
  name: string;
  nameAr: string;
  image: string | null;
  orderNumber: string;
  deliveredAt: string;
  review: { rating: number; comment: string; isApproved: boolean } | null;
}

/** Only customers with a DELIVERED order containing the product may review it. */
export async function hasReceivedProduct(userId: string, productId: string): Promise<boolean> {
  const n = await prisma.order.count({ where: { userId, orderStatus: 'DELIVERED', items: { some: { productId } } } });
  return n > 0;
}

/**
 * Everything the customer has received, newest first, with their existing review
 * (if any). Optionally limited to one order (for the order page).
 */
export async function reviewablePurchases(userId: string, opts: { orderNumber?: string } = {}): Promise<ReviewablePurchase[]> {
  const orders = await prisma.order.findMany({
    where: { userId, orderStatus: 'DELIVERED', ...(opts.orderNumber ? { orderNumber: opts.orderNumber } : {}) },
    orderBy: { updatedAt: 'desc' },
    select: {
      orderNumber: true,
      updatedAt: true,
      items: { select: { productId: true, image: true, product: { select: { id: true, slug: true, nameEn: true, nameAr: true, images: true, isActive: true } } } },
    },
    take: 50,
  });
  const seen = new Map<string, Omit<ReviewablePurchase, 'review'>>();
  for (const o of orders) {
    for (const i of o.items) {
      const p = i.product;
      if (!p || !p.isActive || seen.has(p.id)) continue;
      seen.set(p.id, {
        productId: p.id,
        slug: p.slug,
        name: p.nameEn,
        nameAr: p.nameAr,
        image: p.images[0] ?? i.image ?? null,
        orderNumber: o.orderNumber,
        deliveredAt: o.updatedAt.toISOString(),
      });
    }
  }
  const reviews = await prisma.review.findMany({
    where: { userId, productId: { in: [...seen.keys()] } },
    select: { productId: true, rating: true, comment: true, isApproved: true },
  });
  const byProduct = new Map(reviews.map((r) => [r.productId, r]));
  return [...seen.values()].map((p) => {
    const r = byProduct.get(p.productId);
    return { ...p, review: r ? { rating: r.rating, comment: r.comment, isApproved: r.isApproved } : null };
  });
}
