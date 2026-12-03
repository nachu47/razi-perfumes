import { handler, ok } from '@/lib/api';
import { requireUser } from '@/lib/session';
import { reviewablePurchases } from '@/lib/reviews';

// GET /api/account/reviews — products the signed-in customer has received, with their review (if any)
export const GET = handler(async () => {
  const user = await requireUser();
  return ok(await reviewablePurchases(user.id));
});
