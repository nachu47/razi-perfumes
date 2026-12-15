import { z } from 'zod';
import { ApiError, handler, ok, readJson } from '@/lib/api';
import { requireAdmin } from '@/lib/session';
import { deleteUnusedUploads, uploadImage } from '@/lib/storage';

// POST /api/admin/upload (multipart: file, folder?) → { url }
export const POST = handler(async (req: Request) => {
  await requireAdmin();
  const form = await req.formData();
  const file = form.get('file');
  if (!(file instanceof File)) throw new ApiError(400, 'No file uploaded');
  const folder = String(form.get('folder') || 'products').replace(/[^a-z0-9-]/gi, '').slice(0, 30) || 'products';
  return ok({ url: await uploadImage(file, folder) }, { status: 201 });
});

// DELETE /api/admin/upload { urls } → removes uploads that were never saved anywhere
export const DELETE = handler(async (req: Request) => {
  await requireAdmin();
  const { urls } = z.object({ urls: z.array(z.string().url()).max(50) }).parse(await readJson(req));
  return ok({ deleted: await deleteUnusedUploads(urls) });
});
