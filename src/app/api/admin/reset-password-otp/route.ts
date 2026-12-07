import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { checkRateLimit, clearRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
    try {
        const { email, otp, newPassword } = await request.json();

        if (!email || !otp || !newPassword) {
            return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
        }

        if (String(newPassword).length < 6) {
            return NextResponse.json({ message: "Password must be at least 6 characters." }, { status: 400 });
        }

        const cleanEmail = String(email).trim().toLowerCase();
        const ip = getClientIp(request);
        const rateKey = `admin-reset-otp:${ip}:${cleanEmail}`;
        const rl = checkRateLimit(rateKey, 6, 10 * 60 * 1000);
        if (!rl.allowed) {
            return NextResponse.json(
                { message: "Too many OTP attempts. Please request a fresh OTP after 10 minutes." },
                { status: 429 }
            );
        }

        const admin = await prisma.admin.findFirst({
            where: { email: { equals: cleanEmail, mode: "insensitive" } },
        });

        if (!admin || admin.role !== "SUPER_ADMIN") {
            return NextResponse.json({ message: "Invalid request" }, { status: 400 });
        }

        if (!admin.otp || !admin.otpExpiry) {
            return NextResponse.json({ message: "No OTP was requested" }, { status: 400 });
        }

        if (new Date() > admin.otpExpiry) {
            return NextResponse.json({ message: "OTP has expired. Please request a new one." }, { status: 400 });
        }

        if (admin.otp !== String(otp).trim()) {
            return NextResponse.json({ message: "Invalid OTP" }, { status: 400 });
        }

        clearRateLimit(rateKey);

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        await prisma.admin.update({
            where: { id: admin.id },
            data: {
                password: hashedPassword,
                otp: null,
                otpExpiry: null,
            },
        });

        return NextResponse.json({ message: "Password reset successfully" }, { status: 200 });
    } catch (error) {
        console.error("Reset password error:", error);
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}
