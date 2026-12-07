import type { NextConfig } from "next";

const nextConfig: NextConfig = {
    output: "standalone",
    serverExternalPackages: ["pdf-parse"],
    outputFileTracingIncludes: {
        "/api/register": ["./node_modules/pdf-parse/**/*"],
    },
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "X-Frame-Options", value: "SAMEORIGIN" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                    { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
                ],
            },
        ];
    },
    async redirects() {
        return [
            {
                source: "/debug-login",
                destination: "/login",
                permanent: false,
            },
        ];
    },
};

export default nextConfig;
