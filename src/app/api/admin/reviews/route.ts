import { prisma } from '@/lib/prisma';
import { handler, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { absoluteUrl } from '@/lib/site';

// GET /api/admin/reviews?status=pending|approved|awaiting
//  - pending / approved / (all): reviews, each with the delivered order that verifies the purchase
//  - awaiting: delivered purchases (signed-in customers) that have no review yet
export const GET = handler(async (req: Request) => {
  await requireAdmin();
  const status = new URL(req.url).searchParams.get('status');

  if (status === 'awaiting') {
    const orders = await prisma.order.findMany({
      where: { orderStatus: 'DELIVERED', userId: { not: null } },
      orderBy: { updatedAt: 'desc' },
      take: 300,
      select: {
        orderNumber: true,
        updatedAt: true,
        userId: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
        phone: true,
        items: { select: { productId: true, name: true, image: true, product: { select: { slug: true, images: true } } } },
      },
    });
    const reviewed = await prisma.review.findMany({
      where: { userId: { in: [...new Set(orders.map((o) => o.userId!))] } },
      select: { userId: true, productId: true },
    });
    const done = new Set(reviewed.map((r) => `${r.userId}:${r.productId}`));
    const seen = new Set<string>();
    const rows = [];
    for (const o of orders) {
      for (const i of o.items) {
        if (!i.productId || !i.product) continue;
        const key = `${o.userId}:${i.productId}`;
        if (done.has(key) || seen.has(key)) continue;
        seen.add(key);
        rows.push({
          key,
          orderNumber: o.orderNumber,
          deliveredAt: o.updatedAt.toISOString(),
          customer: { ...o.user!, phone: o.user!.phone || o.phone },
          product: { name: i.name, slug: i.product.slug, image: i.product.images[0] ?? i.image },
          reviewUrl: absoluteUrl(`/account/orders/${o.orderNumber}#review`),
        });
      }
    }
    return ok(rows);
  }

  const rows = await prisma.review.findMany({
    where: status === 'pending' ? { isApproved: false } : status === 'approved' ? { isApproved: true } : {},
    include: { product: { select: { nameEn: true, slug: true, images: true } }, user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  // Which delivered order proves each purchase
  const proofs = await prisma.order.findMany({
    where: { orderStatus: 'DELIVERED', userId: { in: [...new Set(rows.map((r) => r.userId))] } },
    select: { orderNumber: true, userId: true, items: { select: { productId: true } } },
  });
  const proofOf = (userId: string, productId: string) => proofs.find((o) => o.userId === userId && o.items.some((i) => i.productId === productId))?.orderNumber ?? null;
  return ok(
    rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      product: { nameEn: r.product.nameEn, slug: r.product.slug, image: r.product.images[0] ?? null },
      verifiedOrder: proofOf(r.userId, r.productId),
    })),
  );
});
