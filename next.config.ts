import type { NextConfig } from "next";

// GitHub Pages처럼 하위 경로에 배포할 때 NEXT_PUBLIC_BASE_PATH=/저장소명 으로 빌드한다.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
