import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getSupabaseConfig } from '@/lib/supabase/client';

const UPLOAD_DIR = path.join(process.cwd(), 'public', 'images', 'custom');

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  svg: 'image/svg+xml',
};

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawFile = searchParams.get('file') || '';
    const safeFilename = path.basename(rawFile);

    if (!safeFilename) {
      return NextResponse.json({ error: 'Missing file parameter' }, { status: 400 });
    }

    const filePath = path.join(UPLOAD_DIR, safeFilename);
    if (!fs.existsSync(filePath)) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    const ext = safeFilename.split('.').pop()?.toLowerCase() || 'png';
    const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
    const fileBuffer = fs.readFileSync(filePath);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get('content-type') || '';
    let buffer: Buffer;
    let ext = 'png';
    let mimeType = 'image/png';
    let rawDataUri = '';

    if (contentType.includes('application/json')) {
      const body = await request.json();
      const { base64Data } = body;

      if (!base64Data) {
        return NextResponse.json({ error: 'No image data provided' }, { status: 400 });
      }

      rawDataUri = base64Data;
      const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        mimeType = matches[1];
        ext = mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
        buffer = Buffer.from(matches[2], 'base64');
      } else {
        buffer = Buffer.from(base64Data, 'base64');
      }
    } else {
      const formData = await request.formData();
      const file = formData.get('file') as File;

      if (!file) {
        return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      buffer = Buffer.from(bytes);
      ext = file.name.split('.').pop()?.toLowerCase() || 'png';
      mimeType = MIME_BY_EXT[ext] || file.type || 'image/png';
      rawDataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;
    }

    const hash = crypto.createHash('sha256').update(buffer).digest('hex').slice(0, 16);
    const safeFilename = `custom_${hash}.${ext}`;

    // 1. Try uploading to Supabase Storage if configured & user is logged in
    const { isConfigured } = getSupabaseConfig();
    if (isConfigured) {
      try {
        const supabase = await createServerSupabaseClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const storagePath = `${user.id}/${safeFilename}`;
          const { error: uploadError } = await supabase.storage
            .from('kanji-images')
            .upload(storagePath, buffer, {
              contentType: mimeType,
              upsert: true,
            });

          if (!uploadError) {
            const { data: publicUrlData } = supabase.storage
              .from('kanji-images')
              .getPublicUrl(storagePath);

            if (publicUrlData?.publicUrl) {
              return NextResponse.json({ url: publicUrlData.publicUrl });
            }
          } else {
            console.warn('Supabase Storage upload fallback:', uploadError.message);
          }
        }
      } catch (storageErr) {
        console.warn('Supabase Storage error, falling back:', storageErr);
      }
    }

    // 2. Try writing to local disk (works on localhost, read-only on Vercel)
    try {
      if (!fs.existsSync(UPLOAD_DIR)) {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      }
      const filePath = path.join(UPLOAD_DIR, safeFilename);
      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, buffer);
      }
      return NextResponse.json({
        url: `/images/custom/${safeFilename}`,
      });
    } catch {
      // 3. Fallback on serverless (Vercel) if Storage bucket isn't ready yet: return inline Data URI
      return NextResponse.json({
        url: rawDataUri,
      });
    }
  } catch (err: any) {
    console.error('Upload error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
