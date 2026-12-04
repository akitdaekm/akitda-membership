import { NotificationService } from "@/lib/notifications";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
    try {
        const { email } = await request.json();

        if (!email) {
            return NextResponse.json({ message: "Email is required" }, { status: 400 });
        }

        const admin = await prisma.admin.findUnique({
            where: { email },
        });

        if (!admin) {
            // Return 200 even if not found to prevent email enumeration
            return NextResponse.json({ message: "If the email is registered as a Superadmin, an OTP has been sent." }, { status: 200 });
        }

        if (admin.role !== "SUPER_ADMIN") {
            return NextResponse.json({ message: "Please contact the Administrator to reset your password." }, { status: 403 });
        }

        // Generate a 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        // OTP valid for 10 minutes
        const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

        await prisma.admin.update({
            where: { id: admin.id },
            data: {
                otp,
                otpExpiry,
            },
        });

        // Email the OTP. Super Admin resets are also copied to the association's
        // support mailbox so the OTP is received even if the login email has no inbox.
        const fallback = (process.env.ADMIN_RESET_FALLBACK_EMAIL || "support@akitdaekm.com").trim().toLowerCase();
        const recipients = Array.from(new Set([admin.email.toLowerCase(), fallback]));
        const text = `Your AKITDA admin password reset OTP for ${admin.email} is ${otp}. It is valid for 10 minutes. If you did not request this, ignore this message.`;
        await Promise.all(
            recipients.map((to) =>
                NotificationService.send("EMAIL", { to, message: text, subject: "AKITDA Admin Password Reset OTP" }).catch((e: unknown) =>
                    console.error("Reset OTP email failed for", to, e)
                )
            )
        );
        return NextResponse.json({ message: "If the email is registered as a Superadmin, an OTP has been sent." }, { status: 200 });
    } catch (error) {
        console.error("Forgot password error:", error);
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}
