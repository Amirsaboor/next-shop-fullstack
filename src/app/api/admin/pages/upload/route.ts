import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { connection, NextResponse } from 'next/server';

import { handleApiError } from '@/lib/api/handle-api-error';
import { requireAdmin } from '@/lib/auth/require-admin';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function detectImageType(buffer: Buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', extension: 'jpg' };
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { mime: 'image/png', extension: 'png' };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { mime: 'image/webp', extension: 'webp' };
  }
  return null;
}

export async function POST(request: Request) {
  await connection();

  try {
    await requireAdmin();

    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, message: 'فایل تصویر ارسال نشده است' }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ success: false, message: 'حجم تصویر باید بیشتر از صفر و حداکثر ۵ مگابایت باشد' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageType(buffer);
    if (!detected || (file.type && file.type !== detected.mime)) {
      return NextResponse.json({
        success: false,
        message: 'فرمت تصویر معتبر نیست. فقط JPG، PNG و WebP مجاز هستند',
      }, { status: 400 });
    }

    const fileName = randomUUID() + '.' + detected.extension;
    const uploadDirectory = path.join(process.cwd(), 'public', 'uploads', 'pages');
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(path.join(uploadDirectory, fileName), buffer, { flag: 'wx' });

    return NextResponse.json({
      success: true,
      data: { url: '/uploads/pages/' + fileName, fileName, size: file.size, mimeType: detected.mime },
    }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'POST /api/admin/pages/upload error:', 'خطا در بارگذاری تصویر صفحه');
  }
}
