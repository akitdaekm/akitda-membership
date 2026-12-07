import { NextResponse } from "next/server";
import AdmZip from "adm-zip";
import path from "path";
import fs from "fs/promises";
import { getAuthedAdmin } from "@/lib/admin-auth";

const SAFE_RESTORE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".jfif", ".pdf"]);

export async function POST(request: Request) {
    try {
        const admin = await getAuthedAdmin(request);
        if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        if (admin.role !== "SUPER_ADMIN") return NextResponse.json({ message: "Forbidden" }, { status: 403 });

        const formData = await request.formData();
        const file = formData.get("backupFile") as File;

        if (!file) {
            return NextResponse.json({ message: "No backup file provided" }, { status: 400 });
        }

        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);

        const zip = new AdmZip(buffer);
        const zipEntries = zip.getEntries();

        const hasDb = zipEntries.some((entry: AdmZip.IZipEntry) => entry.entryName === "dev.db");
        if (!hasDb) {
            return NextResponse.json({ message: "Invalid backup file: dev.db missing" }, { status: 400 });
        }

        const prismaPath = path.resolve(process.cwd(), "prisma");
        const publicUploadsRoot = path.resolve(process.cwd(), "public", "uploads");

        for (const entry of zipEntries) {
            if (entry.isDirectory) continue;
            const normName = entry.entryName.replace(/\\/g, "/");
            if (normName.includes("..")) {
                continue; // Reject Zip-Slip traversal entries
            }

            if (normName === "dev.db") {
                await fs.mkdir(prismaPath, { recursive: true });
                await fs.writeFile(path.join(prismaPath, "dev.db"), entry.getData());
            } else if (normName.startsWith("uploads/")) {
                const ext = path.extname(normName).toLowerCase();
                if (!SAFE_RESTORE_EXTS.has(ext)) continue;

                const targetPath = path.resolve(process.cwd(), "public", normName);
                if (!targetPath.startsWith(publicUploadsRoot + path.sep)) continue;

                await fs.mkdir(path.dirname(targetPath), { recursive: true });
                await fs.writeFile(targetPath, entry.getData());
            }
        }

        return NextResponse.json({ message: "System restored successfully from backup!" });
    } catch (error) {
        console.error("Restore error:", error);
        return NextResponse.json({ message: (error as Error).message || "Failed to restore system" }, { status: 500 });
    }
}
