import { prisma } from '@/lib/prisma';
import { handler, ok } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { STATIC_LINKS, type LinkOption } from '@/lib/admin/links';

// GET /api/admin/links — every storefront page an admin can link to (for the link picker).
export const GET = handler(async () => {
  await requireAdmin();
  const [collections, products] = await Promise.all([
    prisma.collection.findMany({ select: { slug: true, nameEn: true, image: true, isActive: true }, orderBy: { sortOrder: 'asc' } }),
    prisma.product.findMany({ select: { slug: true, nameEn: true, images: true, isActive: true }, orderBy: { nameEn: 'asc' }, take: 1000 }),
  ]);
  const links: LinkOption[] = [
    ...STATIC_LINKS,
    ...collections.map((c) => ({ href: `/collection/${c.slug}`, label: c.nameEn, group: 'Collection' as const, image: c.image, inactive: !c.isActive })),
    ...products.map((p) => ({ href: `/product/${p.slug}`, label: p.nameEn, group: 'Product' as const, image: p.images[0] ?? null, inactive: !p.isActive })),
  ];
  return ok(links);
});
