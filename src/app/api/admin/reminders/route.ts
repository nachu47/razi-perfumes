import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ApiError, handler, ok, readJson } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { fillTemplate, listReminderCandidates, type ReminderKind } from '@/lib/reminders';
import { sendEmail } from '@/lib/email';
import { reminderEmail } from '@/lib/email-templates';

const emailConfigured = () => Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);

// GET /api/admin/reminders?kind=WISHLIST|CART&q=
// Customers to remind, each with a ready-to-send message filled from the template.
export const GET = handler(async (req: Request) => {
  await requireAdmin();
  const sp = new URL(req.url).searchParams;
  const kind: ReminderKind = sp.get('kind') === 'CART' ? 'CART' : 'WISHLIST';
  const [rows, settings, counts] = await Promise.all([
    listReminderCandidates(kind, sp.get('q')?.trim() || undefined),
    prisma.storeSetting.upsert({ where: { id: 'default' }, update: {}, create: { id: 'default' } }),
    Promise.all([
      prisma.user.count({ where: { wishlistItems: { some: { product: { isActive: true } } } } }),
      prisma.cart.count({ where: { userId: { not: null }, items: { some: {} } } }),
    ]),
  ]);
  const template = kind === 'CART' ? settings.reminderCartTemplate : settings.reminderWishlistTemplate;
  return ok({
    kind,
    emailConfigured: emailConfigured(),
    counts: { WISHLIST: counts[0], CART: counts[1] },
    rows: rows.map((r) => ({ ...r, message: fillTemplate(template, kind, r) })),
  });
});

const sendSchema = z.object({
  userId: z.string().min(1),
  kind: z.enum(['WISHLIST', 'CART']),
  channel: z.enum(['WHATSAPP', 'EMAIL']),
  message: z.string().trim().min(5, 'Write a message first.').max(2000),
});

// POST /api/admin/reminders — record a reminder; for EMAIL also send it.
// WhatsApp is opened by the admin's browser (wa.me link), so here it is only logged.
export const POST = handler(async (req: Request) => {
  const admin = await requireAdmin();
  const body = sendSchema.parse(await readJson(req));
  const user = await prisma.user.findUnique({ where: { id: body.userId }, select: { id: true, email: true, phone: true } });
  if (!user) throw new ApiError(404, 'Customer not found.');

  let delivered = true;
  if (body.channel === 'EMAIL') {
    const [row] = (await listReminderCandidates(body.kind)).filter((r) => r.user.id === user.id);
    const mail = reminderEmail({ kind: body.kind, message: body.message, products: row?.products ?? [] });
    delivered = await sendEmail({ to: user.email, ...mail });
    if (!delivered) throw new ApiError(502, 'The email could not be sent. Check the email settings and try again.');
  } else if (!user.phone) {
    throw new ApiError(400, 'This customer has no phone number.');
  }

  const reminder = await prisma.reminder.create({
    data: { userId: user.id, kind: body.kind, channel: body.channel, message: body.message, sentById: admin.id },
  });
  return ok({ id: reminder.id, createdAt: reminder.createdAt.toISOString(), emailDelivered: body.channel === 'EMAIL' ? emailConfigured() : null });
});
