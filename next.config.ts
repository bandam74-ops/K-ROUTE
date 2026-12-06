import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 내장 PostgreSQL(WASM)은 번들링하지 않고 Node에서 직접 로드
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    // 관리자 사진 업로드(최대 4MB)·백업 복구 파일
    serverActions: { bodySizeLimit: "25mb" },
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
