import type { NextConfig } from "next";

/**
 * GitHub Pages 정적 배포.
 * 저장소 경로(예: /K-ROUTE)는 배포 워크플로에서 NEXT_PUBLIC_BASE_PATH 로 주입한다. 로컬 개발 시에는 빈 값.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
};

export default nextConfig;
