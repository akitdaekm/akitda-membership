import nodemailer from "nodemailer";
import { resolveWhatsAppGatewayUrl } from "@/lib/whatsapp-gateway";
import { resolveSmtpConfig } from "@/lib/smtp-config";
import { prisma } from "@/lib/prisma";

type NotificationChannel = "SMS" | "WHATSAPP" | "EMAIL";

interface EmailAttachment {
    filename: string;
    content: Buffer | string;
    encoding?: string;
    contentType?: string;
}

interface NotificationPayload {
    to: string;               // Phone number or Email
    message: string;          // Content
    subject?: string;         // For Email
    html?: string;            // Optional HTML for Email
    imageBase64?: string;     // Optional base64 image for WhatsApp media message
    attachments?: EmailAttachment[]; // Optional attachments for Email
}

async function sendWhatsAppMessage(mobile: string, message: string, imageBase64?: string): Promise<boolean> {
    try {
        let cleanMobile = mobile.replace(/[^0-9]/g, "");
        if (cleanMobile.length === 11 && cleanMobile.startsWith("0")) {
            cleanMobile = cleanMobile.slice(1);
        }
        if (cleanMobile.length === 10) {
            cleanMobile = `91${cleanMobile}`;
        }
        if (cleanMobile.length < 10) return false;

        const apiUrl = await resolveWhatsAppGatewayUrl();
        const apiKey = process.env.WHATSAPP_API_KEY || "my_secret_key_123";
        const endpoint = apiUrl.includes("/api/") ? apiUrl : `${apiUrl}/api/sendText`;

        const bodyPayload: Record<string, string> = {
            to: `${cleanMobile}@c.us`,
            content: message,
        };
        if (imageBase64) {
            bodyPayload.imageBase64 = imageBase64;
        }

        const res = await fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "api_key": apiKey,
                "X-API-Key": apiKey,
            },
            body: JSON.stringify(bodyPayload),
            signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) {
            console.warn("[NotificationService WhatsApp] Failed:", res.status, await res.text().catch(() => ""));
            return false;
        }
        return true;
    } catch (error) {
        console.error("[NotificationService WhatsApp Error]:", error);
        return false;
    }
}

let pooledTransporter: { key: string; transporter: nodemailer.Transporter } | null = null;

function getPooledTransporter(smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
}): nodemailer.Transporter {
    const key = `${smtp.host}:${smtp.port}:${smtp.user}`;
    if (pooledTransporter && pooledTransporter.key === key) {
        return pooledTransporter.transporter;
    }
    const transporter = nodemailer.createTransport({
        pool: true,
        maxConnections: 3,
        maxMessages: 50,
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: { user: smtp.user, pass: smtp.pass },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 12000,
    });
    pooledTransporter = { key, transporter };
    return transporter;
}

async function sendEmailMessage(
    to: string,
    subject: string,
    text: string,
    html?: string,
    attachments?: EmailAttachment[]
): Promise<boolean> {
    const smtp = await resolveSmtpConfig();

    if (!smtp || !to) {
        console.warn("[NotificationService Email] SMTP credentials or recipient missing. Skipped.");
        return false;
    }

    try {
        const transporter = getPooledTransporter(smtp);

        await transporter.sendMail({
            from: smtp.from,
            to,
            subject,
            text,
            html:
                html ||
                `<div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px;"><h2 style="color: #1e3a8a;">AKITDA Ernakulam</h2><p style="white-space: pre-line; color: #334155; line-height: 1.6;">${text}</p><hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" /><p style="color: #64748b; font-size: 12px;">All Kerala IT Dealers Association (AKITDA)</p></div>`,
            attachments,
        });
        return true;
    } catch (error) {
        console.error("[NotificationService Email Error]:", error);
        return false;
    }
}

export function formatMemberGreeting(
    primaryMemberName?: string | null,
    companyName?: string | null
): string {
    const primary = primaryMemberName?.trim() || "";
    const company = companyName?.trim() || "";
    if (primary && company) {
        return `${primary} (${company})`;
    }
    return primary || company || "Member";
}

/**
 * Resolves Ernakulam Committee WhatsApp numbers (President, Secretary, Treasurer)
 * from OfficeBearer + Admin records so payment proof alerts reach the committee.
 */
async function resolveCommitteeContacts(): Promise<{ phones: string[]; emails: string[] }> {
    const phoneSet = new Set<string>();
    const emailSet = new Set<string>(["support@akitdaekm.com"]);

    try {
        const bearers = await prisma.officeBearer.findMany({
            where: {
                OR: [
                    { position: { contains: "President", mode: "insensitive" } },
                    { position: { contains: "Secretary", mode: "insensitive" } },
                    { position: { contains: "Treasurer", mode: "insensitive" } },
                ],
            },
            select: { position: true, district: true, phone: true },
        });

        for (const b of bearers) {
            const pos = (b.position || "").trim().toLowerCase();
            // Exclude Vice President / Joint Secretary unless they also have an admin account
            if (pos === "president" || pos === "secretary" || pos === "treasurer") {
                const digits = (b.phone || "").replace(/\D/g, "").slice(-10);
                if (digits.length === 10) phoneSet.add(digits);
            }
        }

        const admins = await prisma.admin.findMany({
            where: {
                OR: [
                    { email: { contains: "akitdaekm.com", mode: "insensitive" } },
                    { role: "SUPER_ADMIN" },
                ],
            },
            select: { email: true, phone: true, whatsapp: true },
        });

        for (const a of admins) {
            const p = (a.whatsapp || a.phone || "").replace(/\D/g, "").slice(-10);
            if (p.length === 10) phoneSet.add(p);
            if (a.email && a.email.toLowerCase().endsWith("@akitdaekm.com")) {
                if (a.email.toLowerCase() === "support@akitdaekm.com") {
                    emailSet.add(a.email.toLowerCase());
                }
            }
        }
    } catch (e) {
        console.warn("[NotificationService] Failed resolving committee contacts:", e);
    }

    return {
        phones: Array.from(phoneSet),
        emails: Array.from(emailSet),
    };
}

export const NotificationService = {
    async send(channel: NotificationChannel, payload: NotificationPayload) {
        console.log(`[NotificationService] Sending ${channel} to ${payload.to}`);
        if (channel === "WHATSAPP") {
            return sendWhatsAppMessage(payload.to, payload.message, payload.imageBase64);
        }
        if (channel === "EMAIL") {
            return sendEmailMessage(
                payload.to,
                payload.subject || "AKITDA Membership Update",
                payload.message,
                payload.html,
                payload.attachments
            );
        }
        return true;
    },

    async sendWelcome(name: string, phone: string, email?: string) {
        const message = `Welcome to AKITDA, ${name}!\n\nYour membership application has been received and is currently pending Committee Approval (any 2 of President, Secretary, Treasurer).\n\nOnce approved, you will receive another notification and can log in at https://akitdaekm.com/login using OTP.`;
        await Promise.all([
            this.send("WHATSAPP", { to: phone, message }),
            email
                ? this.send("EMAIL", {
                      to: email,
                      subject: "Welcome to AKITDA - Application Received",
                      message,
                  })
                : Promise.resolve(false),
        ]);
    },

    async sendApprovalNotification(name: string, phone: string, email?: string, amount?: number, upiId?: string, bankBlock?: string) {
        const feeLine = amount ? `\nPayable Fee: Rs. ${amount.toLocaleString("en-IN")}${upiId ? `\nUPI ID: ${upiId}` : ""}\n` : "";
        const bankSection = bankBlock ? `\n${bankBlock}\n` : "";
        const message = `Congratulations ${name}!\n\nYour AKITDA membership application has been APPROVED by the Committee.${feeLine}${bankSection}\nPlease follow these steps to activate your membership:\n1. Log in at https://akitdaekm.com/login using OTP.\n2. Pay via UPI QR/App or Bank Transfer (NEFT/IMPS/RTGS).\n3. Update your UTR / Bank Reference No., Payer Account Name, and upload your Payment Screenshot on the dashboard.\n\nOnce verified, you can download your Official Receipt and Membership Certificate.`;
        await Promise.all([
            this.send("WHATSAPP", { to: phone, message }),
            email
                ? this.send("EMAIL", {
                      to: email,
                      subject: "AKITDA Application Approved - Complete Payment & Upload Screenshot",
                      message,
                  })
                : Promise.resolve(false),
        ]);
    },

    async sendPaymentUpdateReminder(opts: {
        name: string;
        phone: string;
        email?: string;
        amount: number;
        upiId: string;
        upiRemark: string;
        bankBlock?: string;
    }) {
        const bankSection = opts.bankBlock ? `\n\n${opts.bankBlock}` : "";
        const message = `Dear ${opts.name},\n\nGentle reminder from AKITDA Ernakulam: Your membership application is APPROVED.\n\n• Payable Amount: Rs. ${opts.amount.toLocaleString("en-IN")}\n• UPI ID: ${opts.upiId}\n• Reference Note: ${opts.upiRemark}${bankSection}\n\nIf you have not paid yet, or if you have already paid via UPI or Bank Transfer, please log in at https://akitdaekm.com/login using OTP, update your UTR / Bank Reference No. & Payer Account Name, and upload your Payment Screenshot on the dashboard so we can verify and activate your membership.`;
        await Promise.all([
            this.send("WHATSAPP", { to: opts.phone, message }),
            opts.email
                ? this.send("EMAIL", {
                      to: opts.email,
                      subject: "AKITDA Membership - Update Payment & Upload Screenshot",
                      message,
                  })
                : Promise.resolve(false),
        ]);
    },

    async sendCommitteePaymentSubmittedAlert(opts: {
        companyName: string;
        memberGreeting: string;
        memberMobile: string;
        memberEmail: string;
        amount: number;
        memberType: string;
        utr: string;
        payerName: string;
        payerPhone?: string;
        screenshotUrl: string;
        screenshotBuffer?: Buffer;
        screenshotMimeType?: string;
        screenshotFilename?: string;
    }) {
        const { phones, emails } = await resolveCommitteeContacts();
        const appBase = process.env.APP_URL && !process.env.APP_URL.includes("localhost")
            ? process.env.APP_URL
            : "https://akitdaekm.com";
        const fullProofLink = opts.screenshotUrl.startsWith("http")
            ? opts.screenshotUrl
            : opts.screenshotUrl.startsWith("data:")
            ? `${appBase}/admin/dashboard`
            : `${appBase}${opts.screenshotUrl}`;

        const caption =
            `💳 *AKITDA Payment Proof Submitted*\n\n` +
            `🏢 *Firm:* ${opts.companyName}\n` +
            `👤 *Member:* ${opts.memberGreeting}\n` +
            `📱 *Mobile:* ${opts.memberMobile}\n` +
            `💰 *Amount:* ₹${opts.amount.toLocaleString("en-IN")} (${opts.memberType === "NEW" ? "New Member" : "Renewal"})\n` +
            `🔢 *UTR:* ${opts.utr}\n` +
            `🏦 *Paid By:* ${opts.payerName}${opts.payerPhone ? ` (${opts.payerPhone})` : ""}\n` +
            `🖼️ *Proof:* ${fullProofLink}\n\n` +
            `Verify in Admin Panel: ${appBase}/admin/dashboard`;

        const isImage = Boolean(
            opts.screenshotBuffer &&
            opts.screenshotBuffer.byteLength <= 1_800_000 &&
            opts.screenshotMimeType &&
            opts.screenshotMimeType.toLowerCase().startsWith("image/")
        );
        const imageBase64 = isImage && opts.screenshotBuffer
            ? opts.screenshotBuffer.toString("base64")
            : undefined;

        const attachments: EmailAttachment[] = [];
        if (opts.screenshotBuffer) {
            attachments.push({
                filename: opts.screenshotFilename || `payment-proof-${opts.utr}.jpg`,
                content: opts.screenshotBuffer,
                contentType: opts.screenshotMimeType || "application/octet-stream",
            });
        }

        const waTasks = phones.map((phone) =>
            this.send("WHATSAPP", {
                to: phone,
                message: caption,
                imageBase64,
            }).catch((err) => {
                console.warn("[Committee WA Alert Error]:", phone, err);
                return false;
            })
        );

        const emailTasks = emails.map((to) =>
            this.send("EMAIL", {
                to,
                subject: `AKITDA Payment Proof: ${opts.companyName} - Rs. ${opts.amount} (UTR: ${opts.utr})`,
                message: caption.replace(/\*/g, ""),
                attachments,
            }).catch((err) => {
                console.warn("[Committee Email Alert Error]:", to, err);
                return false;
            })
        );

        // Also send receipt-of-proof acknowledgement to the member
        const memberAck = `Dear ${opts.memberGreeting},\n\nWe have received your AKITDA payment proof:\n• Amount: Rs. ${opts.amount.toLocaleString("en-IN")}\n• UTR: ${opts.utr}\n• Paid By: ${opts.payerName}\n\nOur committee has been notified and will activate your membership shortly after bank verification.`;
        const ackTasks = [
            this.send("WHATSAPP", { to: opts.memberMobile, message: memberAck }).catch(() => false),
            opts.memberEmail
                ? this.send("EMAIL", {
                      to: opts.memberEmail,
                      subject: "AKITDA Payment Proof Received - Pending Verification",
                      message: memberAck,
                  }).catch(() => false)
                : Promise.resolve(false),
        ];

        await Promise.all([...waTasks, ...emailTasks, ...ackTasks]);
    },

    async sendActivationNotification(name: string, phone: string, email?: string, membershipId?: string) {
        const idText = membershipId ? ` (Membership ID: ${membershipId})` : "";
        const message = `Dear ${name},\n\nYour AKITDA Membership${idText} is now ACTIVE! You can log in at https://akitdaekm.com/login using OTP to download your Receipt and Membership Certificate.`;
        await Promise.all([
            this.send("WHATSAPP", { to: phone, message }),
            email
                ? this.send("EMAIL", {
                      to: email,
                      subject: "AKITDA Membership Activated",
                      message,
                  })
                : Promise.resolve(false),
        ]);
    },

    async sendPaymentReceipt(name: string, phone: string, receiptNo: string) {
        const message = `Dear ${name}, Payment received for AKITDA Membership. Receipt No: ${receiptNo}. Your membership is now ACTIVE. Log in at https://akitdaekm.com/login to download your certificate and receipt.`;
        await this.send("WHATSAPP", { to: phone, message });
    },

    async sendInvoiceNotification(name: string, phone: string, email: string, invoiceNo: string) {
        // Tax invoices are not issued; message the member about receipt & certificate instead.
        const message = `Dear ${name}, Your payment for AKITDA Membership has been verified (Receipt No: ${invoiceNo}). Your membership is now ACTIVE. You can download your Receipt and Certificate from your dashboard at https://akitdaekm.com/login.`;
        await Promise.all([
            this.send("WHATSAPP", { to: phone, message }),
            this.send("EMAIL", { to: email, message, subject: "AKITDA Membership Payment Verified" }),
        ]);
    },
};
