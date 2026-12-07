import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { SignJWT } from "jose";
import { getJwtSecret, getPermissionsForAdmin } from "@/lib/admin-auth";
import { checkRateLimit, clearRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
    try {
        const { email: rawEmail, password, client } = await request.json();
        const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";

        if (!email || !password) {
            return NextResponse.json(
                { message: "Missing email or password" },
                { status: 400 }
            );
        }

        const ip = getClientIp(request);
        const rateKey = `admin-login:${ip}:${email}`;
        const rl = checkRateLimit(rateKey, 8, 10 * 60 * 1000);
        if (!rl.allowed) {
            return NextResponse.json(
                { message: `Too many login attempts. Please wait ${Math.ceil(rl.retryAfterSec / 60)} minutes or use Forgot Password.` },
                { status: 429 }
            );
        }

        const admin = await prisma.admin.findFirst({
            where: { email: { equals: email, mode: "insensitive" } },
        });

        if (!admin) {
            return NextResponse.json(
                { message: "Invalid credentials" },
                { status: 401 }
            );
        }

        const isValid = await bcrypt.compare(password, admin.password);

        if (!isValid) {
            return NextResponse.json(
                { message: "Invalid credentials" },
                { status: 401 }
            );
        }

        clearRateLimit(rateKey);

        const isMobile = client === "mobile";
        const token = await new SignJWT({ id: admin.id, email: admin.email, role: admin.role })
            .setProtectedHeader({ alg: "HS256" })
            .setExpirationTime(isMobile ? "30d" : "24h")
            .sign(getJwtSecret());

        if (isMobile) {
            return NextResponse.json({
                message: "Login successful",
                token,
                admin: {
                    id: admin.id,
                    email: admin.email,
                    role: admin.role,
                    name: admin.name,
                    permissions: await getPermissionsForAdmin(admin.id, admin.role),
                },
            });
        }

        (await cookies()).set("admin_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24,
            path: "/",
        });

        return NextResponse.json({ message: "Login successful" });
    } catch (error) {
        console.error("Admin login error:", error);
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}
