import { NextResponse } from "next/server";
import { verifyAndClearOtp } from "@/lib/otp";
import { SignJWT } from "jose";
import { cookies } from "next/headers";
import { getJwtSecret } from "@/lib/admin-auth";
import { checkRateLimit, clearRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { identifier, otp } = body;

        if (!identifier || !otp) {
            return NextResponse.json(
                { message: "Identifier and OTP are required" },
                { status: 400 }
            );
        }

        const ip = getClientIp(request);
        const rateKey = `member-otp-verify:${ip}:${String(identifier).trim().toLowerCase()}`;
        const rl = checkRateLimit(rateKey, 8, 10 * 60 * 1000);
        if (!rl.allowed) {
            return NextResponse.json(
                { message: `Too many incorrect OTP attempts. Please try again after ${Math.ceil(rl.retryAfterSec / 60)} minutes.` },
                { status: 429 }
            );
        }

        const verification = await verifyAndClearOtp(identifier, otp);

        if (!verification.success || !verification.member) {
            return NextResponse.json(
                { message: verification.message },
                { status: 401 }
            );
        }

        clearRateLimit(rateKey);

        const member = verification.member;

        if (member.status !== "APPROVED" && member.status !== "ACTIVE" && member.status !== "PAYMENT_PENDING") {
            return NextResponse.json(
                { message: "Membership not approved yet. Please wait for admin approval." },
                { status: 403 }
            );
        }

        const token = await new SignJWT({ id: member.id, role: "MEMBER" })
            .setProtectedHeader({ alg: "HS256" })
            .setExpirationTime("24h")
            .sign(getJwtSecret());

        (await cookies()).set("member_token", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 60 * 60 * 24,
            path: "/",
        });

        return NextResponse.json({
            message: "Login successful",
            token,
        });
    } catch (error) {
        console.error("[Verifying OTP] Error:", error);
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}
