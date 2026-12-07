import { writeFile, mkdir } from "fs/promises";
import { join, extname } from "path";
import fs from "fs";

const ALLOWED_EXTENSIONS = new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".webp",
    ".gif",
    ".bmp",
    ".jfif",
    ".pdf",
]);

const MIME_TO_EXT: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/bmp": ".bmp",
    "application/pdf": ".pdf",
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Save an uploaded file securely with strict extension & MIME validation to
 * prevent Stored XSS (.html/.svg/.js) and path traversal.
 */
export async function saveUploadedFile(
    file: File,
    folderName: string = "uploads",
    prefix: string = "file"
): Promise<string> {
    const bytes = await file.arrayBuffer();
    if (bytes.byteLength > MAX_UPLOAD_BYTES) {
        throw new Error("Uploaded file exceeds maximum allowed size (10 MB).");
    }

    const mimeType = (file.type || "").toLowerCase();
    const rawExt = file.name ? extname(file.name).toLowerCase() : "";
    const resolvedExt = ALLOWED_EXTENSIONS.has(rawExt)
        ? rawExt
        : MIME_TO_EXT[mimeType] || "";

    if (!resolvedExt || !ALLOWED_EXTENSIONS.has(resolvedExt)) {
        throw new Error("Unsupported file type. Only JPG, PNG, WEBP, GIF, and PDF files are allowed.");
    }

    const buffer = Buffer.from(bytes);

    const isVercel = Boolean(process.env.VERCEL || process.env.NEXT_PUBLIC_VERCEL_ENV);
    const safeMime = MIME_TO_EXT[mimeType] ? mimeType : resolvedExt === ".pdf" ? "application/pdf" : "image/png";

    if (isVercel) {
        const base64 = buffer.toString("base64");
        return `data:${safeMime};base64,${base64}`;
    }

    const cleanFolder = folderName
        .replace(/\\/g, "/")
        .split("/")
        .filter((seg) => seg && seg !== "." && seg !== "..")
        .join("/");

    try {
        const uploadDir = join(process.cwd(), "public", cleanFolder);
        if (!fs.existsSync(uploadDir)) {
            await mkdir(uploadDir, { recursive: true });
        }

        const baseName = file.name
            ? file.name.slice(0, file.name.length - rawExt.length).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60)
            : "document";
        const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 30);
        const filename = `${safePrefix}-${Date.now()}-${baseName || "doc"}${resolvedExt}`;
        const filepath = join(uploadDir, filename);
        await writeFile(filepath, buffer);

        return `/${cleanFolder}/${filename}`;
    } catch (error) {
        console.warn("[Upload Warning] File write failed, falling back to Data URL:", error);
        const base64 = buffer.toString("base64");
        return `data:${safeMime};base64,${base64}`;
    }
}
