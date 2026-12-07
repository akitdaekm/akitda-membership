import http from "http";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import makeWASocket, {
    DisconnectReason,
    useMultiFileAuthState,
    fetchLatestBaileysVersion,
} from "@whiskeysockets/baileys";
import pino from "pino";
import qrcodeTerminal from "qrcode-terminal";
import QRCode from "qrcode";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Auto-load .env from project root if available
try {
    const envPath = path.join(__dirname, "../.env");
    if (fs.existsSync(envPath)) {
        if (typeof process.loadEnvFile === "function") {
            process.loadEnvFile(envPath);
        } else {
            const envContent = fs.readFileSync(envPath, "utf-8");
            for (const line of envContent.split("\n")) {
                const trimmed = line.trim();
                if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
                    const [k, ...v] = trimmed.split("=");
                    const val = v.join("=").replace(/^["'](.*)["']$/, "$1");
                    if (!process.env[k.trim()]) {
                        process.env[k.trim()] = val.trim();
                    }
                }
            }
        }
    }
} catch (e) {
    console.warn("Could not load .env file:", e.message);
}

const PORT = process.env.PORT || 8085;
const API_KEY = process.env.WHATSAPP_API_KEY || "my_secret_key_123";
const prisma = new PrismaClient();
const authPath = path.join(__dirname, "../baileys_auth");

// Sync auth folder with PostgreSQL so Render or server restarts preserve WhatsApp session
async function restoreAuthFromDb(targetDir) {
    try {
        if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });
        const records = await prisma.setting.findMany({
            where: { key: { startsWith: "baileys_auth:" } },
        });
        if (records.length > 0) {
            for (const rec of records) {
                const filename = rec.key.replace("baileys_auth:", "");
                const filePath = path.join(targetDir, filename);
                fs.writeFileSync(filePath, rec.value, "utf-8");
            }
            console.log(`[DB Auth Restore] Restored ${records.length} session files from database.`);
        }
    } catch (e) {
        console.warn("[DB Auth Restore Warning]:", e.message);
    }
}

async function backupAuthToDb(sourceDir) {
    try {
        if (!fs.existsSync(sourceDir)) return;
        const files = fs.readdirSync(sourceDir);
        for (const file of files) {
            if (file.endsWith(".json")) {
                const content = fs.readFileSync(path.join(sourceDir, file), "utf-8");
                await prisma.setting.upsert({
                    where: { key: `baileys_auth:${file}` },
                    update: { value: content },
                    create: { key: `baileys_auth:${file}`, value: content },
                });
            }
        }
        console.log(`[DB Auth Backup] Synced session files to database.`);
    } catch (e) {
        console.warn("[DB Auth Backup Warning]:", e.message);
    }
}

async function clearAuthFromDb() {
    try {
        await prisma.setting.deleteMany({
            where: { key: { startsWith: "baileys_auth:" } },
        });
        console.log("[DB Auth] Cleared session files from database.");
    } catch (e) {
        console.warn("[DB Auth Clear Warning]:", e.message);
    }
}

let sock = null;
let latestQR = null;
let isConnected = false;
let userJid = null;

async function startWhatsApp() {
    const authPath = path.join(__dirname, "../baileys_auth");
    const { state, saveCreds } = await useMultiFileAuthState(authPath);
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
        version,
        logger: pino({ level: "silent" }),
        printQRInTerminal: false,
        auth: state,
        browser: ["AKITDA Portal", "Chrome", "1.0.0"],
        keepAliveIntervalMs: 25000,
        connectTimeoutMs: 30000,
        defaultQueryTimeoutMs: 20000,
        syncFullHistory: false,
    });

    sock.ev.on("creds.update", async () => {
        await saveCreds();
        backupAuthToDb(authPath).catch(() => {});
    });

    sock.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            latestQR = qr;
            console.log("\n=======================================================");
            console.log("   SCAN THIS QR CODE IN WHATSAPP TO CONNECT:");
            console.log(`   (Or open in browser: http://localhost:${PORT})`);
            console.log("=======================================================\n");
            qrcodeTerminal.generate(qr, { small: true });
        }

        if (connection === "close") {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
            isConnected = false;
            userJid = null;
            console.log(`Connection closed (code: ${statusCode}). Reconnecting: ${shouldReconnect}`);
            if (shouldReconnect) {
                setTimeout(startWhatsApp, 3000);
            } else {
                console.log("Logged out. Please delete 'baileys_auth' folder and restart to rescan.");
                clearAuthFromDb().catch(() => {});
            }
        } else if (connection === "open") {
            isConnected = true;
            latestQR = null;
            userJid = sock.user?.id || "Connected";
            console.log("\n=======================================================");
            console.log(`   WHATSAPP CONNECTED SUCCESSFULLY! [${userJid}]`);
            console.log(`   HTTP API ready at: http://localhost:${PORT}`);
            console.log("=======================================================\n");
            backupAuthToDb(authPath).catch(() => {});
        }
    });
}

// HTTP API Server
const server = http.createServer(async (req, res) => {
    // Enable CORS
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, api_key, X-API-Key");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
    }

    const url = new URL(req.url, `http://localhost:${PORT}`);

    // Home / QR Display in Browser
    if (url.pathname === "/" || url.pathname === "/qr") {
        res.writeHead(200, { "Content-Type": "text/html" });
        if (isConnected) {
            res.end(`
                <!DOCTYPE html>
                <html>
                <head><title>AKITDA WhatsApp Server</title><meta name="viewport" content="width=device-width, initial-scale=1"></head>
                <body style="font-family: Arial, sans-serif; text-align: center; padding: 40px; background: #0b1120; color: #fff;">
                    <h1 style="color: #22c55e;">&#10004; WhatsApp Server is Connected!</h1>
                    <p style="color: #94a3b8; font-size: 18px;">Account: <strong>${userJid}</strong></p>
                    <p style="color: #64748b;">Ready to dispatch OTPs to any mobile number.</p>
                </body>
                </html>
            `);
            return;
        }

        if (latestQR) {
            const qrImage = await QRCode.toDataURL(latestQR, { width: 320 });
            res.end(`
                <!DOCTYPE html>
                <html>
                <head>
                    <title>Scan WhatsApp QR Code</title>
                    <meta name="viewport" content="width=device-width, initial-scale=1">
                    <meta http-equiv="refresh" content="5">
                </head>
                <body style="font-family: Arial, sans-serif; text-align: center; padding: 40px; background: #0b1120; color: #fff;">
                    <h2>Scan with WhatsApp on your phone</h2>
                    <p style="color: #94a3b8;">WhatsApp > Linked Devices > Link a Device</p>
                    <div style="background: #fff; padding: 15px; display: inline-block; border-radius: 12px; margin-top: 15px;">
                        <img src="${qrImage}" alt="WhatsApp QR Code" style="display: block;" />
                    </div>
                    <p style="color: #64748b; font-size: 13px; margin-top: 20px;">Page auto-refreshes every 5 seconds...</p>
                </body>
                </html>
            `);
            return;
        }

        res.end(`
            <!DOCTYPE html>
            <html>
            <head><title>AKITDA WhatsApp</title><meta http-equiv="refresh" content="3"></head>
            <body style="font-family: Arial, sans-serif; text-align: center; padding: 40px; background: #0b1120; color: #fff;">
                <h2>Generating WhatsApp QR Code...</h2>
                <p style="color: #94a3b8;">Please wait a moment.</p>
            </body>
            </html>
        `);
        return;
    }

    // Health check
    if (url.pathname === "/health" || url.pathname === "/api/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok", connected: isConnected, user: userJid }));
        return;
    }

    // Send Text Message endpoint (compatible with Open-WA & Baileys)
    if (url.pathname === "/api/sendText" || url.pathname === "/api/messages/sendText" || url.pathname === "/send") {
        if (req.method !== "POST") {
            res.writeHead(405, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Method not allowed. Use POST." }));
            return;
        }

        const providedKey = req.headers["x-api-key"] || req.headers["api_key"];
        if (API_KEY && providedKey !== API_KEY) {
            res.writeHead(401, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ error: "Unauthorized. Invalid API key." }));
            return;
        }

        let body = "";
        req.on("data", chunk => { body += chunk; });
        req.on("end", async () => {
            try {
                const { to, content, imageBase64 } = JSON.parse(body || "{}");
                if (!to || (!content && !imageBase64)) {
                    res.writeHead(400, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ error: "Missing 'to' or 'content'/'imageBase64' in body" }));
                    return;
                }

                if (!isConnected || !sock) {
                    res.writeHead(503, { "Content-Type": "application/json" });
                    res.end(JSON.stringify({ error: "WhatsApp is not connected yet. Please scan the QR code." }));
                    return;
                }

                // Format JID: remove non-digits, strip leading 0 on 11-digit Indian numbers, ensure country code 91 if 10 digits
                let cleanNumber = to.replace(/[^0-9]/g, "");
                if (cleanNumber.length === 11 && cleanNumber.startsWith("0")) {
                    cleanNumber = cleanNumber.slice(1);
                }
                if (cleanNumber.length === 10) {
                    cleanNumber = `91${cleanNumber}`;
                }
                const jid = `${cleanNumber}@s.whatsapp.net`;

                console.log(`[WhatsApp Outgoing] Sending ${imageBase64 ? "image" : "message"} to: ${jid}`);
                const msgPayload = imageBase64
                    ? {
                          image: Buffer.from(imageBase64.replace(/^data:image\/\w+;base64,/, ""), "base64"),
                          caption: content || "",
                      }
                    : { text: content };
                const sentMessage = await sock.sendMessage(jid, msgPayload);

                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ success: true, messageId: sentMessage.key.id, to: jid }));
            } catch (err) {
                console.error("[WhatsApp Send Error]:", err);
                res.writeHead(500, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ error: err.message || "Failed to send message" }));
            }
        });
        return;
    }

    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "Endpoint not found" }));
});

server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
        console.error(`\n[Server Error] Port ${PORT} is already in use by another instance!`);
        console.error(`Please stop the previous WhatsApp server before starting a new one.\n`);
        process.exit(1);
    } else {
        console.error("[Server Error]:", err);
    }
});

async function saveTunnelUrlToDb(url) {
    try {
        await prisma.setting.upsert({
            where: { key: "WHATSAPP_API_URL" },
            update: { value: url },
            create: { key: "WHATSAPP_API_URL", value: url },
        });
        console.log(`[DB Auto-Sync] Successfully updated WHATSAPP_API_URL in database to:\n   ${url}\n`);
    } catch (e) {
        console.warn("[DB Auto-Sync Warning] Could not update Setting in database:", e.message);
    }
}

server.listen(Number(PORT), "0.0.0.0", async () => {
    console.log(`\n=======================================================`);
    console.log(`>>> AKITDA WhatsApp Server running on port ${PORT} <<<`);
    console.log(`=======================================================\n`);

    await restoreAuthFromDb(authPath);

    // Check if running on Render (RENDER_EXTERNAL_URL) or custom public host
    const publicUrl = process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL;
    if (publicUrl) {
        console.log(`>>> RUNNING IN CLOUD (Render): ${publicUrl} <<<\n`);
        await saveTunnelUrlToDb(publicUrl);
    } else {
        try {
            const { startTunnel } = await import("untun");
            const tunnel = await startTunnel({ port: PORT });
            const tunnelUrl = await tunnel.getURL();
            console.log(`>>> PUBLIC INTERNET TUNNEL: ${tunnelUrl} <<<\n`);
            await saveTunnelUrlToDb(tunnelUrl);
        } catch (e) {
            console.log("Note: Local tunnel auto-start skipped:", e.message);
        }
    }

    startWhatsApp();
});
