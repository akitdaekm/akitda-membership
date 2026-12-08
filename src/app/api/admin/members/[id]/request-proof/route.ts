import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { getFinancialYear } from "@/lib/financial-year";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";

export async function POST(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await props.params;

        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }

        const member = await prisma.member.findUnique({
            where: { id },
            include: {
                partners: { orderBy: { id: "asc" }, take: 1 },
                payments: { orderBy: { createdAt: "desc" }, take: 5 },
            },
        });

        if (!member) {
            return NextResponse.json({ message: "Member not found" }, { status: 404 });
        }

        if (member.status === "ACTIVE") {
            return NextResponse.json({ message: "Member is already Active." }, { status: 400 });
        }

        if (member.status === "REJECTED") {
            return NextResponse.json(
                { message: "Member is Rejected. Please restore the member first." },
                { status: 400 }
            );
        }

        const existingAssigned = member.payments.find(
            (p) => (p.status === "AWAITING_PAYMENT" || p.status === "DECLINED" || p.status === "PENDING") && p.amount > 0
        );
        const amount = existingAssigned
            ? Number(existingAssigned.amount)
            : member.memberType === "EXISTING"
            ? 1416
            : 3776;
        const feeLabel =
            amount === 1416
                ? "Annual Renewal Fee (including GST)"
                : "New Membership Fee (Admission + Annual + GST)";

        // Mark / ensure an AWAITING_PAYMENT record with proofRequested=true so /pay/[id]?upload=1 is unlocked
        const awaitingRow = member.payments.find((p) => p.status === "AWAITING_PAYMENT");
        if (awaitingRow) {
            let meta: Record<string, unknown> = {};
            if (awaitingRow.breakdown) {
                try {
                    meta = JSON.parse(awaitingRow.breakdown) || {};
                } catch {
                    /* ignore */
                }
            }
            await prisma.payment.update({
                where: { id: awaitingRow.id },
                data: {
                    breakdown: JSON.stringify({
                        ...meta,
                        feeLabel: meta.feeLabel || feeLabel,
                        proofRequested: true,
                        proofRequestedAt: new Date().toISOString(),
                    }),
                },
            });
        } else {
            const { startYear } = getFinancialYear();
            await prisma.payment.create({
                data: {
                    memberId: id,
                    amount,
                    year: startYear,
                    status: "AWAITING_PAYMENT",
                    breakdown: JSON.stringify({
                        feeLabel,
                        proofRequested: true,
                        proofRequestedAt: new Date().toISOString(),
                        requestedBy: admin.email,
                    }),
                },
            });
        }

        const appBase =
            process.env.APP_URL && !process.env.APP_URL.includes("localhost")
                ? process.env.APP_URL.replace(/\/$/, "")
                : "https://akitdaekm.com";
        const uploadProofUrl = `${appBase}/pay/${id}?upload=1`;
        const name = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);

        const waMessage =
            `Dear ${name},\n\n` +
            `Please upload your AKITDA Ernakulam membership payment details (*Rs. ${amount.toLocaleString("en-IN")}*) using the link below so we can verify and approve your membership:\n\n` +
            `1. Payer Account Holder Name\n` +
            `2. 12-Digit UPI UTR / Bank Ref No.\n` +
            `3. Payment Screenshot\n\n` +
            `👉 *Upload Here:*\n${uploadProofUrl}`;

        const htmlEmail = `
            <div style="font-family: Arial, sans-serif; max-width: 580px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
                <h2 style="color: #1e3a8a; margin-top: 0;">Upload Payment Screenshot &amp; UTR</h2>
                <p style="color: #334155; font-size: 14px; line-height: 1.6;">Dear <strong>${name}</strong>,</p>
                <p style="color: #334155; font-size: 14px; line-height: 1.6;">
                    Please upload your AKITDA Ernakulam membership payment details (<strong>₹${amount.toLocaleString("en-IN")}</strong>) using the button below so we can verify and approve your membership:
                </p>
                <ul style="color: #334155; font-size: 14px; line-height: 1.7;">
                    <li><strong>Payer Account Holder Name</strong></li>
                    <li><strong>12-Digit UPI UTR / Bank Ref No.</strong></li>
                    <li><strong>Payment Screenshot</strong></li>
                </ul>
                <div style="text-align: center; margin: 22px 0;">
                    <a href="${uploadProofUrl}" style="display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 15px; padding: 13px 26px; border-radius: 8px;">
                        Upload Payment Screenshot &amp; UTR
                    </a>
                </div>
                <p style="color: #64748b; font-size: 12px; text-align: center;">
                    Direct Link: <a href="${uploadProofUrl}" style="color: #2563eb;">${uploadProofUrl}</a>
                </p>
            </div>
        `;

        const waSent = await NotificationService.send("WHATSAPP", {
            to: member.primaryMobile,
            message: waMessage,
        });

        void NotificationService.send("EMAIL", {
            to: member.primaryEmail,
            subject: `Action Required: Upload Payment Screenshot & UTR — AKITDA (${member.companyName})`,
            message: waMessage.replace(/\*/g, ""),
            html: htmlEmail,
        }).catch((e) => console.warn("Background proof-request email error:", e));

        return NextResponse.json({
            message: waSent
                ? `Screenshot & UTR upload link sent via WhatsApp & Email to ${member.companyName} (${member.primaryMobile}).`
                : `Email queued, but WhatsApp failed to send — please check Settings -> WhatsApp Gateway Status.`,
            uploadProofUrl,
        });
    } catch (error) {
        console.error("Request payment proof error:", error);
        return NextResponse.json({ message: "Internal server error" }, { status: 500 });
    }
}
