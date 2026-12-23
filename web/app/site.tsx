import { Languages, Send } from "lucide-react";
import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import type { UiLang } from "@/lib/i18n";
import { Offline } from "./offline";
import { StudioLoader } from "./studio-loader";
import { ThemeToggle } from "./theme-toggle";
import "./globals.css";

const body = Be_Vietnam_Pro({ variable: "--font-body", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600"] });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin", "vietnamese"] });

const TELEGRAM = "https://t.me/LOLISUKI18";

// Static pages cannot use t(): both languages are built by the same process.
const COPY = {
  vi: {
    title: "ScriptAloud: đọc kịch bản thành tiếng",
    description: "Dán đoạn văn hay kịch bản, phân vai, tải MP3 hoặc video. Giọng Việt, Anh và 5 ngôn ngữ khác, chạy ngay trong trình duyệt.",
    promise: "Chạy ngay trên máy bạn, kịch bản không gửi đi đâu.",
    theme: "Đổi nền sáng/tối",
    contact: "Liên hệ qua Telegram",
    headline: ["Kịch bản của bạn,", "đọc thành tiếng"],
    other: { lang: "en", label: "English", href: "/en" },
  },
  en: {
    title: "ScriptAloud: turn scripts into voices",
    description: "Paste a text or a script, cast the roles, save an MP3 or a video. Voices in English, Vietnamese and 5 more languages, right in your browser.",
    promise: "Runs on your own device. Your script is never uploaded.",
    theme: "Light/dark",
    contact: "Contact on Telegram",
    headline: ["Your script,", "read out loud"],
    other: { lang: "vi", label: "Tiếng Việt", href: "/" },
  },
};

export const metadataFor = (lang: UiLang): Metadata => ({
  title: COPY[lang].title,
  description: COPY[lang].description,
  openGraph: { siteName: "ScriptAloud", type: "website", locale: { vi: "vi_VN", en: "en_US" }[lang], title: COPY[lang].title, description: COPY[lang].description },
  twitter: { card: "summary_large_image" },
  manifest: `/${lang}.webmanifest`,
  alternates: { languages: { vi: "/", en: "/en" } },
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e6ebef" },
    { media: "(prefers-color-scheme: dark)", color: "#10171e" },
  ],
};

/** Runs before the first paint, so a dark page does not flash white. */
const THEME_SCRIPT = `try{const t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch{}`;

export function Shell({ lang, children }: { lang: UiLang; children: ReactNode }) {
  return (
    <html lang={lang} className={`${body.variable} ${display.variable}`} suppressHydrationWarning>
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

/** The same bars as in icon.svg. */
function Logo() {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className="size-8">
      <rect width="32" height="32" rx="6" fill="#ffe14d" />
      <path d="M6 13v6m5-10v14m5-11v8m5-12v16m5-10v4" stroke="#16212c" strokeWidth="2.6" />
    </svg>
  );
}

export function Home({ lang }: { lang: UiLang }) {
  const { promise, theme, contact, headline, other } = COPY[lang];
  return (
    <>
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pt-6 sm:px-6">
        <p className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
          <Logo />
          ScriptAloud
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-faded">
          <p>{promise}</p>
          <ThemeToggle label={theme} />
          <Link href={other.href} lang={other.lang} prefetch={false} className="inline-flex items-center gap-1.5 rounded-sm font-medium text-ink underline underline-offset-4">
            <Languages />
            {other.label}
          </Link>
          <a href={TELEGRAM} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-sm font-medium text-ink underline underline-offset-4">
            <Send />
            {contact}
          </a>
        </div>
      </header>
      <h1 className="mx-auto max-w-6xl px-4 pt-10 pb-8 font-display text-4xl leading-[1.15] font-bold tracking-tight text-balance sm:px-6 sm:text-6xl">
        {headline[0]} <span className="stroke headline-stroke">{headline[1]}</span>
      </h1>
      <StudioLoader />
    </>
  );
}
