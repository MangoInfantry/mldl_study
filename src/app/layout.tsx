import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ServiceWorker } from "@/components/service-worker";
import { StoreHydrator } from "@/components/store-hydrator";
import "./globals.css";

const pretendard = localFont({
  src: "../../node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "45 920",
  display: "swap",
});

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const metadata: Metadata = {
  title: "DS 필기 문제은행",
  description: "12살도 이해하는 데이터 사이언스 필기 문제은행",
  manifest: `${basePath}/manifest.webmanifest`,
  icons: { icon: `${basePath}/icons/icon-192.png`, apple: `${basePath}/icons/icon-180.png` },
  appleWebApp: { capable: true, title: "DS 필기", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${pretendard.variable} antialiased`}>
      <body>
        <div className="mx-auto min-h-dvh max-w-[600px] bg-background">
          <StoreHydrator>{children}</StoreHydrator>
        </div>
        <ServiceWorker />
      </body>
    </html>
  );
}
