import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { nextReceiptNumber } from "@/lib/receipt-number";
import { prisma } from "@/lib/prisma";
import { getAuthedAdmin } from "@/lib/admin-auth";
import { NotificationService, formatMemberGreeting } from "@/lib/notifications";
import { getFinancialYear } from "@/lib/financial-year";
import { generateNextMembershipId } from "@/lib/membership-id";
import { buildUpiRemark, buildUpiUri, formatBankDetailsBlock, getPaymentSettings } from "@/lib/payment-settings";

async function dispatchApprovedPaymentDetails(member: {
    id: string;
    companyName: string;
    memberType: string;
    primaryMobile: string;
    primaryEmail: string;
    partners?: { name: string }[];
}) {
    const isExisting = member.memberType === "EXISTING";
    const amount = isExisting ? 1416 : 3776;
    const feeType = isExisting ? "RENEWAL" : "NEW";
    const feeLabel = isExisting
        ? "Annual Renewal Fee (including GST)"
        : "New Membership Fee (Admission + Annual + GST)";

    const paySettings = await getPaymentSettings();
    const upiRemark = buildUpiRemark(member.primaryMobile, member.companyName);
    const upiLink = buildUpiUri({
        upiId: paySettings.upiId,
        payeeName: paySettings.payeeName,
        amount,
        remark: upiRemark,
    });

    const { startYear } = getFinancialYear();

    await prisma.payment.updateMany({
        where: { memberId: member.id, status: "AWAITING_PAYMENT" },
        data: { status: "CANCELLED" },
    });

    await prisma.payment.create({
        data: {
            memberId: member.id,
            amount,
            year: startYear,
            status: "AWAITING_PAYMENT",
            breakdown: JSON.stringify({ feeType, feeLabel, paymentLink: upiLink, upiRemark }),
        },
    });

    const appBase =
        process.env.APP_URL && !process.env.APP_URL.includes("localhost")
            ? process.env.APP_URL.replace(/\/$/, "")
            : "https://akitdaekm.com";
    const directPayUrl = `${appBase}/pay/${member.id}?open=1`;

    const qrBuffer = await QRCode.toBuffer(upiLink, { width: 420, margin: 2 });
    const qrBase64 = qrBuffer.toString("base64");

    const recipientName = formatMemberGreeting(member.partners?.[0]?.name, member.companyName);
    const bankBlock = formatBankDetailsBlock(paySettings);
    const bankSection = bankBlock ? `\n${bankBlock}\n` : "";

    const message =
        `Congratulations ${recipientName}!\n\n` +
        `Your AKITDA membership application has been APPROVED by the Committee.\n` +
        `💰 *Payable Fee:* Rs. ${amount.toLocaleString("en-IN")} (${feeLabel})\n\n` +
        `👉 *Tap Here to Pay Directly & Upload Screenshot:*\n` +
        `${directPayUrl}\n\n` +
        `📱 *UPI ID:* ${paySettings.upiId}\n` +
        `📝 *Reference:* ${upiRemark}\n` +
        `${bankSection}\n` +
        `You can also log in anytime at ${appBase}/login using OTP to complete payment and upload your UTR & Payment Screenshot.`;

    const htmlEmail = `
        <div style="font-family: Arial, sans-serif; max-width: 580px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background: #ffffff;">
            <h2 style="color: #1e3a8a; margin-top: 0;">AKITDA Application Approved</h2>
            <p style="color: #334155; font-size: 14px; line-height: 1.6;">Dear <strong>${recipientName}</strong>,</p>
            <p style="color: #334155; font-size: 14px; line-height: 1.6;">
                Your AKITDA membership application has been <strong>APPROVED</strong> by the Committee.
            </p>
            <div style="background: #f0fdf4; border: 1px solid #86efac; border-radius: 10px; padding: 16px; margin: 18px 0; text-align: center;">
                <div style="font-size: 12px; color: #166534; text-transform: uppercase; font-weight: bold;">${feeLabel}</div>
                <div style="font-size: 28px; font-weight: 800; color: #14532d; margin: 6px 0;">₹${amount.toLocaleString("en-IN")}</div>
                <a href="${directPayUrl}" style="display: inline-block; margin-top: 10px; background: #16a34a; color: #ffffff; text-decoration: none; font-weight: bold; font-size: 15px; padding: 12px 26px; border-radius: 8px;">
                    Tap Here to Pay Now (UPI App / QR) &amp; Upload Screenshot
                </a>
            </div>
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; font-size: 13px; color: #334155; line-height: 1.7;">
                <div><strong>UPI ID:</strong> <span style="font-family: monospace;">${paySettings.upiId}</span></div>
                <div><strong>Reference Note:</strong> <span style="font-family: monospace;">${upiRemark}</span></div>
                ${
                    paySettings.accountNumber
                        ? `<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 10px 0;" />
                           <div><strong>Bank Transfer (NEFT / IMPS / RTGS):</strong></div>
                           <div>Account Name: <strong>${paySettings.accountName}</strong></div>
                           <div>Bank: ${paySettings.bankName}${paySettings.branchName ? ` (${paySettings.branchName})` : ""}</div>
                           <div>Account No: <strong style="font-family: monospace;">${paySettings.accountNumber}</strong></div>
                           <div>IFSC Code: <strong style="font-family: monospace;">${paySettings.ifscCode}</strong></div>`
                        : ""
                }
            </div>
        </div>
    `;

    await Promise.all([
        NotificationService.send("WHATSAPP", {
            to: member.primaryMobile,
            message,
            imageBase64: qrBase64,
        }),
        NotificationService.send("EMAIL", {
            to: member.primaryEmail,
            subject: `AKITDA Application Approved - Pay Rs. ${amount.toLocaleString("en-IN")}`,
            message: message.replace(/\*/g, ""),
            html: htmlEmail,
            attachments: [
                {
                    filename: `AKITDA_Payment_QR_${amount}.png`,
                    content: qrBuffer,
                    contentType: "image/png",
                },
            ],
        }),
    ]);
}

export async function PUT(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const params = await props.params;
        const { id } = params;
        const body = await request.json();
        const { status, approvalPresident, approvalSecretary, approvalTreasurer, markExistingPaid, memberType } = body;

        const currentMember = await prisma.member.findUnique({ where: { id } });
        if (!currentMember) {
            return NextResponse.json({ message: "Member not found" }, { status: 404 });
        }

        const admin = await getAuthedAdmin(request);
        if (!admin) {
            return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
        }
        const role: string = admin.role;

        const wantsApprovalChange =
            typeof approvalPresident === "boolean" ||
            typeof approvalSecretary === "boolean" ||
            typeof approvalTreasurer === "boolean" ||
            !!status;
        if (wantsApprovalChange && !admin.permissions.approveMembers) {
            return NextResponse.json({ message: "You do not have permission to approve members." }, { status: 403 });
        }
        if (markExistingPaid && !admin.permissions.activateMembers) {
            return NextResponse.json({ message: "You do not have permission to activate members." }, { status: 403 });
        }

        const data: any = {};
        if (typeof approvalPresident === "boolean") data.approvalPresident = approvalPresident;
        if (typeof approvalSecretary === "boolean") data.approvalSecretary = approvalSecretary;
        if (typeof approvalTreasurer === "boolean") data.approvalTreasurer = approvalTreasurer;
        if (memberType === "NEW" || memberType === "EXISTING") {
            data.memberType = memberType;
        }

        if (data.approvalPresident !== undefined && role !== "PRESIDENT" && role !== "SUPER_ADMIN") {
            return NextResponse.json({ message: "Only President can update this." }, { status: 403 });
        }
        if (data.approvalSecretary !== undefined && role !== "SECRETARY" && role !== "SUPER_ADMIN") {
            return NextResponse.json({ message: "Only Secretary can update this." }, { status: 403 });
        }
        if (data.approvalTreasurer !== undefined && role !== "TREASURER" && role !== "SUPER_ADMIN") {
            return NextResponse.json({ message: "Only Treasurer can update this." }, { status: 403 });
        }

        const p = data.approvalPresident ?? currentMember.approvalPresident;
        const s = data.approvalSecretary ?? currentMember.approvalSecretary;
        const t = data.approvalTreasurer ?? currentMember.approvalTreasurer;
        const approvalCount = (p ? 1 : 0) + (s ? 1 : 0) + (t ? 1 : 0);

        if (markExistingPaid) {
            if (approvalCount < 2) {
                return NextResponse.json(
                    { message: "At least 2 Committee approvals (President, Secretary, Treasurer) are required before activating." },
                    { status: 400 }
                );
            }

            let newMembershipId = currentMember.membershipId;
            if (!newMembershipId) {
                newMembershipId = await generateNextMembershipId();
            }

            const validUntil = new Date();
            validUntil.setFullYear(validUntil.getFullYear() + 1);
            const { startYear } = getFinancialYear();

            await prisma.payment.create({
                data: {
                    memberId: id,
                    amount: 0,
                    year: startYear,
                    status: "PAID",
                    transactionId: `EXISTING_PAID_${Date.now()}`,
                    receiptNumber: await nextReceiptNumber(),
                    paymentDate: new Date(),
                    breakdown: JSON.stringify({ note: "Marked already paid by committee" }),
                },
            });

            data.status = "ACTIVE";
            data.membershipId = newMembershipId;
            data.validUntil = validUntil;
            data.memberType = "EXISTING";

            const member = await prisma.member.update({
                where: { id },
                data,
                include: { partners: { orderBy: { id: "asc" }, take: 1 } },
            });

            try {
                await NotificationService.sendActivationNotification(
                    formatMemberGreeting(member.partners?.[0]?.name, member.companyName),
                    member.primaryMobile,
                    member.primaryEmail,
                    member.membershipId || undefined
                );
            } catch (notifyErr) {
                console.warn("Activation notification failed:", notifyErr);
            }

            return NextResponse.json({ member });
        }

        if (status) {
            if (!["APPROVED", "REJECTED", "PENDING"].includes(status)) {
                return NextResponse.json({ message: "Invalid status" }, { status: 400 });
            }

            if (status === "APPROVED" && approvalCount < 2) {
                return NextResponse.json(
                    { message: "At least 2 Committee approvals (President, Secretary, Treasurer) are required." },
                    { status: 400 }
                );
            }
            data.status = status;
        } else if (
            approvalCount >= 2 &&
            (currentMember.status === "PENDING" || currentMember.status === "PROFILE_PENDING")
        ) {
            data.status = "APPROVED";
        }

        const wasAlreadyApprovedOrActive =
            currentMember.status === "APPROVED" ||
            currentMember.status === "PAYMENT_PENDING" ||
            currentMember.status === "ACTIVE";

        const memberTypeChangedWhileApproved =
            currentMember.status === "APPROVED" &&
            (memberType === "NEW" || memberType === "EXISTING") &&
            memberType !== currentMember.memberType;

        // If admin switches NEW <-> EXISTING on an already-APPROVED member, update their awaiting fee row silently
        if (memberTypeChangedWhileApproved) {
            const updatedAmount = memberType === "EXISTING" ? 1416 : 3776;
            await prisma.payment.updateMany({
                where: { memberId: id, status: "AWAITING_PAYMENT" },
                data: { amount: updatedAmount },
            });
        }

        const member = await prisma.member.update({
            where: { id },
            data,
            include: { partners: { orderBy: { id: "asc" }, take: 1 } },
        });

        // When newly approved by Admin/PST, automatically unlock & send exact payment details
        // (Rs. 3,776 for NEW, Rs. 1,416 for EXISTING) via WhatsApp QR + Email + Dashboard!
        if (member.status === "APPROVED" && !wasAlreadyApprovedOrActive) {
            try {
                await dispatchApprovedPaymentDetails(member);
            } catch (notifyErr) {
                console.warn("Auto payment details notification failed:", notifyErr);
            }
        }

        return NextResponse.json({ member });
    } catch (error) {
        console.error("Update Error:", error);
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500 }
        );
    }
}
