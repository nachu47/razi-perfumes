import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { handler, ok, readJson } from '@/lib/api';
import { requireAdmin } from '@/lib/session';

const schema = z.object({
  reminderWishlistTemplate: z.string().trim().min(10).max(1000),
  reminderCartTemplate: z.string().trim().min(10).max(1000),
});

// GET/PUT /api/admin/reminders/templates — the two reminder message templates.
export const GET = handler(async () => {
  await requireAdmin();
  const s = await prisma.storeSetting.upsert({ where: { id: 'default' }, update: {}, create: { id: 'default' } });
  return ok({ reminderWishlistTemplate: s.reminderWishlistTemplate, reminderCartTemplate: s.reminderCartTemplate });
});

export const PUT = handler(async (req: Request) => {
  await requireAdmin();
  const data = schema.parse(await readJson(req));
  const s = await prisma.storeSetting.upsert({ where: { id: 'default' }, update: data, create: { id: 'default', ...data } });
  return ok({ reminderWishlistTemplate: s.reminderWishlistTemplate, reminderCartTemplate: s.reminderCartTemplate });
});
