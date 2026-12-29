import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { join, basename, extname } from "path";

const MIME_TYPES: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".bmp": "image/bmp",
    ".jfif": "image/jpeg",
};

export async function GET(
    _request: Request,
    context: { params: Promise<{ filename: string }> }
) {
    try {
        const { filename } = await context.params;
        const safeName = basename(filename || "");
        const ext = extname(safeName).toLowerCase();
        const contentType = MIME_TYPES[ext];

        if (!safeName || !contentType) {
            return NextResponse.json({ message: "Not found" }, { status: 404 });
        }

        const filePath = join(process.cwd(), "public", "uploads", "about", safeName);
        const data = await readFile(filePath);

        return new NextResponse(data, {
            status: 200,
            headers: {
                "Content-Type": contentType,
                "Cache-Control": "public, max-age=31536000, immutable",
            },
        });
    } catch {
        return NextResponse.json({ message: "Image not found" }, { status: 404 });
    }
}
