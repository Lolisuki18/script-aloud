import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import { Offline } from "./offline";
import "./globals.css";

const body = Be_Vietnam_Pro({ variable: "--font-body", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600"] });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin", "vietnamese"] });

export const metadata: Metadata = {
  title: "ScriptAloud: đọc kịch bản thành tiếng",
  description: "Dán đoạn văn hay kịch bản, phân vai, tải MP3 hoặc video. Giọng Việt, Anh và 5 ngôn ngữ khác, chạy ngay trong trình duyệt.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6ebef" },
    { media: "(prefers-color-scheme: dark)", color: "#10171e" },
  ],
};

/** Runs before the first paint, so a dark page does not flash white. */
const THEME_SCRIPT = `try{const t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <Offline />
      </body>
    </html>
  );
}
