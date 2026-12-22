import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import "./globals.css";

const body = Be_Vietnam_Pro({ variable: "--font-body", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600"] });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin", "vietnamese"] });

export const metadata: Metadata = {
  title: "ScriptAloud: đọc kịch bản thành tiếng",
  description: "Dán kịch bản, phân vai, tải MP3. Giọng Việt và Anh, chạy ngay trong trình duyệt.",
};

export const viewport: Viewport = { themeColor: "#e6ebef" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  );
}
