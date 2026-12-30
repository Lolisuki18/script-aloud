import { Languages, Send } from "lucide-react";
import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";
import type { UiLang } from "@/lib/i18n";
import { TELEGRAM } from "@/lib/report";
import { Offline } from "./offline";
import { StudioLoader } from "./studio-loader";
import { HEADER_LINK } from "./header-link";
import { ThemeToggle } from "./theme-toggle";
import "./globals.css";

const body = Be_Vietnam_Pro({ variable: "--font-body", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600"] });
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin", "vietnamese"] });

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL; // set by Vercel, and follows a custom domain
export const SITE = new URL(host ? `https://${host}` : "http://localhost:3000");
/** The addresses of a page in each language. `path` is empty for the home page. */
export const languagesOf = (path = "") => ({ vi: path || "/", en: `/en${path}`, "x-default": `/en${path}` });
export const alternatesOf = (lang: UiLang, path?: string) => ({ canonical: languagesOf(path)[lang], languages: languagesOf(path) });

// Static pages cannot use t(): both languages are built by the same process.
const COPY = {
  vi: {
    title: "ScriptAloud: đọc kịch bản thành tiếng",
    description: "Dán đoạn văn hay kịch bản, phân vai, tải MP3 hoặc video. Giọng Việt, Anh và 5 ngôn ngữ khác, chạy ngay trong trình duyệt.",
    promise: "Chạy ngay trên máy bạn, kịch bản không gửi đi đâu.",
    theme: "Đổi nền sáng/tối",
    contact: "Liên hệ qua Telegram",
    headline: ["Kịch bản của bạn,", "đọc thành tiếng"],
    other: { lang: "en", label: "English" },
    privacy: "Chính sách riêng tư",
    terms: "Điều khoản sử dụng",
    about: {
      title: "Chuyển văn bản thành giọng nói, có phân vai",
      text: "ScriptAloud đọc kịch bản, truyện, podcast và bài học bằng nhiều giọng khác nhau. Dán đoạn hội thoại, bấm Tự phân vai, chọn giọng cho từng nhân vật, rồi tải MP3 hoặc video có phụ đề. Bạn có thể thêm nhạc nền, tiếng mưa, tiếng gõ cửa, hoặc tự thu giọng mình cho một vai.",
      questions: "Câu hỏi thường gặp",
      faq: [
        ["Có mất phí hay phải đăng ký không?", "Không. ScriptAloud miễn phí, không cần tài khoản và có mã nguồn mở."],
        ["Kịch bản của mình có bị gửi đi đâu không?", "Không. Giọng được tạo ngay trên máy bạn. Kịch bản, bản thu, nhạc và ảnh nằm trong trình duyệt, chỉ rời máy khi bạn tự tải về hoặc chia sẻ."],
        ["Có những giọng nào?", "21 giọng: 6 giọng Việt (miền Bắc và miền Nam), 6 giọng Anh, cùng giọng Tây Ban Nha, Pháp, Ý, Bồ Đào Nha và Hindi. Một bài có thể dùng nhiều ngôn ngữ."],
        ["Vì sao lần đầu phải chờ?", "Trình duyệt cần tải bộ giọng về máy: 325 MB cho tiếng Việt, 92 MB cho tiếng Anh. Những lần sau dùng lại bản đã lưu, kể cả khi mất mạng."],
        ["Dùng âm thanh để làm video kiếm tiền được không?", "Được. Hai bộ giọng Bambu Breeze và Kokoro theo giấy phép Apache-2.0, cho phép dùng thương mại. Nhạc và ảnh bạn tự thêm vào thì theo giấy phép riêng của chúng."],
        ["Nên dùng máy và trình duyệt nào?", "Tốt nhất là máy tính với Chrome hoặc Edge bản mới, vì tạo giọng nhanh hơn và xuất được video. Máy ít bộ nhớ có thể không chạy nổi giọng tiếng Việt."],
      ],
    },
  },
  en: {
    title: "ScriptAloud: turn scripts into voices",
    description: "Paste a text or a script, cast the roles, save an MP3 or a video. Voices in English, Vietnamese and 5 more languages, right in your browser.",
    promise: "Runs on your own device. Your script is never uploaded.",
    theme: "Light/dark",
    contact: "Contact on Telegram",
    headline: ["Your script,", "read out loud"],
    other: { lang: "vi", label: "Tiếng Việt" },
    privacy: "Privacy policy",
    terms: "Terms of use",
    about: {
      title: "Text to speech with a full cast",
      text: "ScriptAloud reads scripts, stories, podcasts and lessons with a different voice for every role. Paste a conversation, press Find roles, choose the voices, then save an MP3 or a video with captions. You can add music, rain or a knock on the door, or record a role yourself.",
      questions: "Questions and answers",
      faq: [
        ["Is it free? Do I need an account?", "It is free and open source, and there is no account."],
        ["Is my script sent anywhere?", "No. The voices are made on your own device. Your script, recordings, music and pictures stay in your browser, and only leave it when you save or share them yourself."],
        ["Which voices are there?", "21 voices: 6 English (American and British), 6 Vietnamese, and Spanish, French, Italian, Portuguese and Hindi. One script can mix languages."],
        ["Why do I have to wait the first time?", "Your browser downloads the voices: 92 MB for English, 325 MB for Vietnamese. After that it uses the saved copy, even offline."],
        ["Can I use the audio in videos that earn money?", "Yes. Both voice models, Kokoro and Bambu Breeze, have the Apache-2.0 licence, which allows commercial use. Music and pictures that you add have their own licences."],
        ["Which device and browser work best?", "A computer with a recent Chrome or Edge: voices are made faster and videos can be exported. Devices with little memory may not manage the Vietnamese voices."],
      ],
    },
  },
} as const;

export const metadataFor = (lang: UiLang): Metadata => ({
  metadataBase: SITE,
  title: COPY[lang].title,
  description: COPY[lang].description,
  openGraph: { siteName: "ScriptAloud", type: "website", locale: { vi: "vi_VN", en: "en_US" }[lang], title: COPY[lang].title, description: COPY[lang].description },
  twitter: { card: "summary_large_image" },
  manifest: `/${lang}.webmanifest`,
  alternates: alternatesOf(lang),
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

/** `path` is the page, so the language link opens the same one. */
export function Header({ lang, path = "" }: { lang: UiLang; path?: string }) {
  const { promise, theme, contact, other } = COPY[lang];
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 pt-3 sm:px-6 sm:pt-6">
      <Link href={languagesOf()[lang]} prefetch={false} className="flex items-center gap-2.5 rounded-sm font-display text-xl font-bold tracking-tight">
        <Logo />
        ScriptAloud
      </Link>
      {/* On phones these are icons, so the script fits on the first screen. */}
      <div className="-mr-2.5 flex items-center text-sm text-faded sm:mr-0 sm:flex-wrap sm:gap-x-4 sm:gap-y-2">
        <p className="hidden sm:block">{promise}</p>
        <ThemeToggle label={theme} />
        <Link href={languagesOf(path)[other.lang]} lang={other.lang} prefetch={false} className={HEADER_LINK}>
          <Languages className="max-sm:size-5" />
          <span className="max-sm:sr-only">{other.label}</span>
        </Link>
        <a href={TELEGRAM} target="_blank" rel="noopener noreferrer" className={HEADER_LINK}>
          <Send className="max-sm:size-5" />
          <span className="max-sm:sr-only">{contact}</span>
        </a>
      </div>
    </header>
  );
}

export function Footer({ lang, className }: { lang: UiLang; className: string }) {
  return (
    <footer className={`mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-3 px-4 pt-14 text-sm sm:px-6 ${className}`}>
      {(["privacy", "terms"] as const).map((page) => (
        <Link key={page} href={languagesOf(`/${page}`)[lang]} prefetch={false} className="font-medium underline underline-offset-4">
          {COPY[lang][page]}
        </Link>
      ))}
    </footer>
  );
}

export function Home({ lang }: { lang: UiLang }) {
  const { headline, about } = COPY[lang];
  return (
    <>
      <Header lang={lang} />
      <h1 className="mx-auto max-w-6xl px-4 pt-3 pb-4 font-display text-[clamp(1rem,5.6vw,2rem)] leading-[1.25] font-bold tracking-tight text-balance sm:px-6 sm:pt-10 sm:pb-8 sm:text-6xl sm:leading-[1.15]">
        {headline[0]} <span className="stroke headline-stroke">{headline[1]}</span>
      </h1>
      <StudioLoader />
      <section className="mx-auto max-w-6xl px-4 pt-14 sm:px-6">
        <h2 className="font-display text-2xl font-bold tracking-tight">{about.title}</h2>
        <p className="mt-3 max-w-[65ch]">{about.text}</p>
        <h2 className="mt-10 font-display text-2xl font-bold tracking-tight">{about.questions}</h2>
        <dl className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {about.faq.map(([question, answer]) => (
            <div key={question}>
              <dt className="font-semibold">{question}</dt>
              <dd className="mt-1 text-faded">{answer}</dd>
            </div>
          ))}
        </dl>
      </section>
      {/* The player bar covers the bottom of the page. */}
      <Footer lang={lang} className="pb-40" />
    </>
  );
}
