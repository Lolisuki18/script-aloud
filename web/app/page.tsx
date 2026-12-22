import { StudioLoader } from "./studio-loader";
import { ThemeToggle } from "./theme-toggle";

export default function Home() {
  return (
    <>
      <header className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 pt-6 sm:px-6">
        <p className="font-display text-xl font-bold tracking-tight">ScriptAloud</p>
        <p className="text-sm text-faded">
          Chạy ngay trên máy bạn, kịch bản không gửi đi đâu. <ThemeToggle />
        </p>
      </header>
      <h1 className="mx-auto max-w-6xl px-4 pt-10 pb-8 font-display text-4xl leading-[1.15] font-bold tracking-tight text-balance sm:px-6 sm:text-6xl">
        Kịch bản của bạn, <span className="stroke headline-stroke">đọc thành tiếng</span>
      </h1>
      <StudioLoader />
    </>
  );
}
