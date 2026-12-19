import { createHash, randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getAuthPayload } from "@/lib/db/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

async function uploadToCloudinary(buffer: Buffer, mimeType: string): Promise<string> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;
  const folder = process.env.CLOUDINARY_FOLDER || "artisan-connect";
  const timestamp = Math.floor(Date.now() / 1000).toString();

  const sigBase = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash("sha1").update(sigBase).digest("hex");

  const formData = new FormData();
  const base64Data = `data:${mimeType};base64,${buffer.toString("base64")}`;
  formData.append("file", base64Data);
  formData.append("api_key", apiKey);
  formData.append("timestamp", timestamp);
  formData.append("folder", folder);
  formData.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: formData,
  });
  const data = (await response.json()) as { secure_url?: string; error?: { message?: string } };
  if (!response.ok || !data.secure_url) {
    throw new Error(data.error?.message || "Cloudinary upload failed.");
  }
  return data.secure_url;
}

export async function POST(request: NextRequest) {
  // Require an authenticated session (or allow during vendor signup via explicit signup flag? No — keep safe:
  // allow vendor avatar uploads from unauth signup only if small single image <= 2MB, OR require auth).
  const payload = getAuthPayload(request);
  const purpose = request.nextUrl.searchParams.get("purpose") || "product";

  if (!payload && purpose !== "avatar") {
    return NextResponse.json({ error: "Please log in to upload product images." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Expected multipart form data with image files." }, { status: 400 });
  }

  const files = formData.getAll("files").concat(formData.getAll("file")).filter((entry): entry is File => entry instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: "No image file provided." }, { status: 400 });
  }
  if (files.length > 5) {
    return NextResponse.json({ error: "You can upload up to 5 images at a time." }, { status: 400 });
  }

  const cloudinaryReady = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET,
  );

  const maxAllowed = !payload && purpose === "avatar" ? 2 * 1024 * 1024 : MAX_SIZE_BYTES;
  const uploadedUrls: string[] = [];

  try {
    for (const file of files) {
      const ext = ALLOWED_TYPES[file.type];
      if (!ext) {
        return NextResponse.json(
          { error: `Unsupported image format (${file.type || "unknown"}). Use JPG, PNG, WebP, or GIF.` },
          { status: 400 },
        );
      }
      if (file.size === 0 || file.size > maxAllowed) {
        return NextResponse.json(
          { error: `Each image must be under ${Math.round(maxAllowed / (1024 * 1024))} MB.` },
          { status: 400 },
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      if (cloudinaryReady) {
        const url = await uploadToCloudinary(buffer, file.type);
        uploadedUrls.push(url);
      } else {
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        fs.mkdirSync(uploadDir, { recursive: true });
        const filename = `${purpose}-${randomUUID().slice(0, 12)}.${ext}`;
        fs.writeFileSync(path.join(uploadDir, filename), buffer);
        uploadedUrls.push(`/uploads/${filename}`);
      }
    }

    return NextResponse.json({
      urls: uploadedUrls,
      url: uploadedUrls[0],
      storage: cloudinaryReady ? "cloudinary" : "local-disk",
    });
  } catch (error) {
    console.error("[api/upload]", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Image upload failed." }, { status: 500 });
  }
}
