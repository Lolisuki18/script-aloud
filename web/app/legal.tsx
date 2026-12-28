import type { Metadata } from "next";
import type { UiLang } from "@/lib/i18n";
import { TELEGRAM } from "@/lib/report";
import { Footer, Header, alternatesOf } from "./site";

export type LegalPage = "privacy" | "terms";
type Copy = { title: string; description: string; sections: [heading: string, ...paragraphs: string[]][] };

const UPDATED = { vi: "Cập nhật ngày 28/12/2026", en: "Updated 28 December 2026" };
const CONTACT = { vi: "Nhắn cho Lolisuki18 qua Telegram", en: "Message Lolisuki18 on Telegram" };

// Every sentence describes what the code does. Change them together.
const COPY: Record<LegalPage, Record<UiLang, Copy>> = {
  privacy: {
    vi: {
      title: "Chính sách riêng tư",
      description: "ScriptAloud giữ gì trong trình duyệt của bạn, kết nối tới đâu, và cách xóa dữ liệu.",
      sections: [
        [
          "Tóm tắt",
          "Kịch bản, bản thu, nhạc và ảnh của bạn nằm trong trình duyệt của bạn. ScriptAloud không có tài khoản, không có máy chủ nhận những nội dung này, không gắn quảng cáo hay công cụ theo dõi, và không dùng cookie.",
        ],
        ["Ai phụ trách trang này", "ScriptAloud là dự án mã nguồn mở của Lolisuki18. Cách liên hệ nằm ở cuối trang này."],
        [
          "Những gì được lưu trong trình duyệt",
          "Kịch bản và cài đặt, nhân vật bạn lưu, câu đã tạo, bản bạn tự thu, nhạc, ảnh, bộ giọng đã tải, và lựa chọn nền sáng hay tối. Những thứ này cần để ứng dụng chạy và để bạn mở lại bài lần sau.",
          "Ai dùng chung trình duyệt với bạn cũng có thể mở các bài này.",
        ],
        [
          "Micro",
          "Trình duyệt chỉ hỏi quyền dùng micro khi bạn tự thu giọng cho một vai. Bản thu được lưu trong trình duyệt và không được tải lên. Bạn có thể rút quyền bất cứ lúc nào trong cài đặt của trình duyệt.",
        ],
        [
          "Những nơi trình duyệt kết nối tới",
          "Vercel là nơi đặt trang web. Hugging Face là nơi trình duyệt tải bộ giọng, sau khi bạn đồng ý tải. Như với mọi trang web, hai bên này nhận địa chỉ IP và thông tin cơ bản về trình duyệt của bạn, và xử lý theo chính sách riêng của họ. Máy chủ của họ có thể ở ngoài nước bạn. Kịch bản và giọng nói của bạn không được gửi kèm.",
          "Link tới Telegram và GitHub chỉ mở khi bạn bấm.",
        ],
        [
          "Khi bạn tự gửi nội dung đi",
          "Link chia sẻ chứa toàn bộ kịch bản trong chính đường link, ở phần trình duyệt không gửi lên máy chủ. Ai có link đều đọc được bài.",
          "Nút Báo lỗi qua Telegram chép nội dung lỗi, tên trình duyệt, số nhân CPU, bộ nhớ, kích thước màn hình và phiên bản ứng dụng. Kịch bản không nằm trong đó. Không có gì được gửi cho tới khi bạn tự dán và gửi. Thông tin bạn gửi chỉ dùng để tìm và sửa lỗi.",
        ],
        [
          "Cách xóa dữ liệu",
          "Dùng mục Xóa bài và Dung lượng trong menu Thêm. Bản tự thu của bài đã xóa vẫn còn cho tới khi bạn dọn ở mục Dung lượng. Để xóa hết, hãy xóa dữ liệu của trang này trong cài đặt trình duyệt.",
          "Nếu bạn từng gửi báo lỗi hay tin nhắn, bạn có thể nhắn qua Telegram để hỏi về nội dung đó hoặc yêu cầu xóa.",
        ],
        ["Khi chính sách thay đổi", "Bản mới sẽ được đăng ở trang này cùng ngày cập nhật."],
      ],
    },
    en: {
      title: "Privacy policy",
      description: "What ScriptAloud keeps in your browser, what it connects to, and how to delete your data.",
      sections: [
        [
          "In short",
          "Your scripts, recordings, music and pictures stay in your browser. ScriptAloud has no accounts, no server that receives them, no ads or tracking tools, and uses no cookies.",
        ],
        ["Who runs this site", "ScriptAloud is an open source project by Lolisuki18. The contact is at the end of this page."],
        [
          "What is kept in your browser",
          "Scripts and settings, characters you keep, finished lines, your own recordings, music, pictures, downloaded voices, and your choice of a light or dark page. The app needs these to work and to open your scripts again next time.",
          "Anyone who uses the same browser can open these scripts too.",
        ],
        [
          "Microphone",
          "Your browser only asks for the microphone when you record a role yourself. Recordings are kept in your browser and are not uploaded. You can take the permission back at any time in your browser's settings.",
        ],
        [
          "What your browser connects to",
          "Vercel hosts this website. Hugging Face is where your browser downloads the voices, after you agree to the download. As with any website, both receive your IP address and basic details about your browser, and handle them under their own policies. Their servers may be outside your country. Your scripts and voice are not sent along.",
          "Links to Telegram and GitHub only open when you click them.",
        ],
        [
          "When you send something yourself",
          "A share link holds the whole script inside the link itself, in a part that browsers do not send to a server. Anyone with the link can read the script.",
          "The button Report on Telegram copies the error, the name of your browser, the number of CPU cores, the memory, the screen size and the version of the app. Your script is not included. Nothing is sent until you paste and send it yourself. What you send is only used to find and fix the problem.",
        ],
        [
          "How to delete your data",
          "Use Delete and Storage in the More menu. Recordings of a deleted script stay until you clear them in Storage. To delete everything, clear the data of this site in your browser's settings.",
          "If you have sent a report or a message, you can ask about it, or ask for it to be deleted, on Telegram.",
        ],
        ["When this policy changes", "The new version will be on this page, with the date of the update."],
      ],
    },
  },
  terms: {
    vi: {
      title: "Điều khoản sử dụng",
      description: "Bạn được làm gì với ScriptAloud và âm thanh tạo ra, và những điều cần biết trước khi dùng.",
      sections: [
        ["Tóm tắt", "ScriptAloud miễn phí. Nội dung bạn viết và tệp bạn tạo là của bạn, và bạn chịu trách nhiệm về cách dùng chúng. Ứng dụng không kèm bảo hành."],
        [
          "Nội dung của bạn",
          "ScriptAloud không nhận quyền gì với kịch bản, bản thu, nhạc, ảnh hay tệp bạn xuất ra. Hãy chỉ dùng nội dung mà bạn có quyền dùng, kể cả nhạc, ảnh và truyện của người khác.",
        ],
        [
          "Âm thanh và video tạo ra",
          "Bạn được dùng chúng cho việc cá nhân và kinh doanh. Hai bộ giọng Bambu Breeze và Kokoro theo giấy phép Apache-2.0. Nhạc và ảnh bạn tự thêm vào thì theo giấy phép riêng của chúng.",
        ],
        [
          "Dùng có trách nhiệm",
          "Đừng dùng trang này để lừa đảo, giả làm người khác, quấy rối hay làm việc trái pháp luật. Khi thu giọng của người khác, hãy xin phép họ trước. Nếu người nghe có thể nhầm giọng máy với người thật, hãy nói rõ đó là giọng máy.",
        ],
        [
          "Không bảo hành",
          "Ứng dụng được cung cấp như hiện có. Giọng máy có thể đọc sai, nên hãy nghe lại trước khi đăng. Trong phạm vi pháp luật cho phép, tác giả không chịu trách nhiệm về thiệt hại do việc dùng ứng dụng gây ra.",
          "Bài của bạn chỉ nằm trong trình duyệt và có thể mất khi trình duyệt dọn bộ nhớ. Hãy dùng Sao lưu tất cả cho những bài quan trọng.",
        ],
        ["Mã nguồn", "Mã nguồn theo giấy phép GPL-3.0 hoặc bản mới hơn. Các điều khoản này nói về việc dùng trang web và không giới hạn quyền mà GPL cho bạn với mã nguồn."],
        ["Khi điều khoản thay đổi", "Trang web và điều khoản có thể thay đổi. Bản mới sẽ được đăng ở đây cùng ngày cập nhật."],
      ],
    },
    en: {
      title: "Terms of use",
      description: "What you may do with ScriptAloud and the audio it makes, and what to know before you use it.",
      sections: [
        ["In short", "ScriptAloud is free. What you write and the files you make are yours, and you are responsible for how you use them. The app comes without a warranty."],
        [
          "Your content",
          "ScriptAloud takes no rights in your scripts, recordings, music, pictures or the files you save. Only use content that you have the right to use, including other people's music, pictures and stories.",
        ],
        [
          "Audio and video you make",
          "You may use them for personal and commercial work. Both voice models, Kokoro and Bambu Breeze, have the Apache-2.0 licence. Music and pictures that you add have their own licences.",
        ],
        [
          "Responsible use",
          "Do not use this site to deceive people, pretend to be someone else, harass anyone or break the law. Ask people before you record their voice. If listeners could take a computer voice for a real person, tell them that it is a computer voice.",
        ],
        [
          "No warranty",
          "The app is provided as it is. Computer voices can misread words, so listen before you publish. As far as the law allows, the author is not liable for damage caused by using the app.",
          "Your scripts are only in your browser, and can be lost when the browser clears its storage. Use Back up all for scripts that matter.",
        ],
        ["Source code", "The source code has the GPL-3.0 licence, or a later version. These terms are about using the website, and do not limit the rights that the GPL gives you to the code."],
        ["When these terms change", "The website and these terms can change. The new version will be here, with the date of the update."],
      ],
    },
  },
};

export const legalMetadata = (page: LegalPage, lang: UiLang): Metadata => ({
  title: `${COPY[page][lang].title} | ScriptAloud`,
  description: COPY[page][lang].description,
  alternates: alternatesOf(lang, `/${page}`),
});

export function Legal({ page, lang }: { page: LegalPage; lang: UiLang }) {
  const { title, sections } = COPY[page][lang];
  return (
    <>
      <Header lang={lang} path={`/${page}`} />
      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
        <h1 className="font-display text-3xl font-bold tracking-tight text-balance sm:text-5xl">{title}</h1>
        <p className="mt-3 text-sm text-faded">{UPDATED[lang]}</p>
        {sections.map(([heading, ...paragraphs]) => (
          <section key={heading} className="mt-8 max-w-[65ch]">
            <h2 className="font-display text-xl font-bold tracking-tight">{heading}</h2>
            {paragraphs.map((text) => (
              <p key={text} className="mt-2">
                {text}
              </p>
            ))}
          </section>
        ))}
        <p className="mt-8">
          <a href={TELEGRAM} target="_blank" rel="noopener noreferrer" className="font-medium underline underline-offset-4">
            {CONTACT[lang]}
          </a>
        </p>
      </main>
      <Footer lang={lang} className="pb-12" />
    </>
  );
}
