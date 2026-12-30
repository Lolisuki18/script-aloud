<div align="center">

<img src="web/public/icon-192.png" alt="" width="88">

# ScriptAloud

**Kịch bản của bạn, đọc thành tiếng.**<br>
Mỗi nhân vật một giọng, chạy ngay trong trình duyệt, kịch bản không rời khỏi máy bạn.

[![Giấy phép GPL-3.0](https://img.shields.io/badge/giấy_phép-GPL--3.0-ffe14d?labelColor=16212c)](LICENSE)
![21 giọng, 7 ngôn ngữ](https://img.shields.io/badge/giọng-21_giọng,_7_ngôn_ngữ-8eecb0?labelColor=16212c)
![Không cần server](https://img.shields.io/badge/server-không_cần-93d2ff?labelColor=16212c)
[![Telegram](https://img.shields.io/badge/Telegram-LOLISUKI18-ff9ec4?labelColor=16212c)](https://t.me/LOLISUKI18)

[Tính năng](#tính-năng) · [Cách viết kịch bản](#cách-viết-kịch-bản) · [Chạy thử](#chạy-thử) · [Đưa lên Vercel](#đưa-lên-vercel) · [Giấy phép](#giấy-phép)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/studio-dark.jpg">
  <img src="docs/studio-light.jpg" alt="Trang soạn kịch bản: lời thoại của Lan, Nam và John được tô màu theo vai, bên phải là giọng, tốc độ và âm lượng từng vai" width="860">
</picture>

<sub>Turn scripts and plain text into voices, right in your browser. The interface is also available in English at <code>/en</code>.</sub>

</div>

## Tính năng

### Phân vai và giọng đọc

- **Nhiều vai hoặc một giọng.** Dán đoạn chat, truyện, kịch bản rồi bấm **Tự phân vai**, hoặc để một giọng đọc hết bài viết.
- **Giọng, tốc độ, âm lượng riêng cho từng vai.** Bấm vào tên nhân vật trong kịch bản để đổi giọng và nghe thử ngay tại chỗ.
- **Tự thu giọng** cho một vai bằng micro, các vai còn lại do máy đọc.
- **Lưu nhân vật** một lần với giọng, tốc độ, âm lượng và ảnh. Bài mới có tên đó thì tự nhận.
- **Cách đọc riêng** cho tên và từ viết tắt.

### Âm thanh

- **12 hiệu ứng** và âm thanh nền dưới lời đọc, do ứng dụng tự tạo, không dùng bản thu của ai.
- **Nhạc nền** tự nhỏ lại khi có người nói.
- **Nghe ngay khi đang tạo**, bấm vào câu bất kỳ để nghe từ đó. Máy chậm thì ứng dụng tạo sẵn một đoạn để đọc không bị ngắt.
- **Nhớ chỗ đang nghe** của từng bài. Nghe hết một chương sách thì tự sang chương sau, đã được tạo sẵn trong lúc bạn nghe.
- **Tốc độ nghe** từ 0.75× đến 2×, đổi ngay lúc đang nghe mà giọng không bị cao hay trầm đi.
- **Hẹn giờ tắt** sau 15, 30, 60 phút hoặc khi hết bài.
- **Điều khiển từ màn hình khóa** và nút trên tai nghe: nghe, dừng, câu trước, câu sau.

### Xuất tệp

| Định dạng | Dùng để |
| --- | --- |
| **MP3, WAV** | Nghe, đăng podcast, dựng tiếp. Tệp MP3 có sẵn tên bài, tên sách và số chương |
| **MP4 dọc, ngang** | TikTok, Reels, Shorts, YouTube. Có ba kiểu chữ, ảnh nền, ảnh từng vai |
| **SRT** | Phụ đề cho phần mềm dựng video |
| **Từng vai, từng chương** | Mỗi vai hoặc mỗi chương một tệp MP3 |
| **Nhiều bài một lượt** | Mỗi bài một tệp MP3, gói trong một tệp zip. Dừng giữa chừng hay trang bị tắt vẫn lấy được các bài đã xong |

### Làm việc với nhiều bài

- **7 bài mẫu**: truyện kể, podcast, học ngoại ngữ, cổ tích, quảng cáo, chuyện ma, thư giãn.
- **Tập tiếp theo** mở bài mới với cùng giọng, nhạc và ảnh.
- **Mở tệp** `.txt`, `.docx`, `.srt`.
- **Mở sách** `.epub`: chọn một giọng cho cả cuốn, mỗi chương thành một bài riêng, gom chung dưới tên sách và mở lại đúng chương đang nghe. Tải cả cuốn thành nhiều tệp MP3 trong một lượt.
- **Tự lưu** trong trình duyệt. Xóa một hoặc nhiều bài, nhầm thì bấm **Hoàn tác**.
- **Dung lượng**: xem trình duyệt đang giữ bao nhiêu, dọn bộ giọng, câu đã tạo và bản tự thu không còn dùng.
- **Sao lưu** tất cả thành một tệp zip, hoặc **chia sẻ** một bài bằng link. Nội dung nằm trong link, không qua server.

### Học ngoại ngữ và tiện ích

- Lặp câu, chừa thời gian nói theo, đọc chậm, hiện song ngữ.
- Nền sáng và tối, giao diện tiếng Việt (`/`) và tiếng Anh (`/en`).
- Cài như ứng dụng và dùng được khi mất mạng.

## Cách viết kịch bản

```text
Quán cà phê nhỏ, 7 giờ tối. [nền: mưa]

Lan: [to] Anh đến muộn 15 phút rồi đấy nhé!
Nam: Anh xin lỗi. [nghỉ 1s] Em gọi gì chưa? [tiếng: chuông cửa]
John: Excuse me, is this seat taken? // Xin lỗi, chỗ này có ai ngồi chưa?
```

| Viết | Kết quả |
| --- | --- |
| `Tên: lời thoại` | Câu của một vai. Dòng không có tên do người kể đọc |
| `[chậm]` `[nhanh]` `[to]` `[nhỏ]` | Đổi cách đọc tới hết dòng, hoặc tới `[thường]` |
| `[nghỉ 2s]` | Dừng 2 giây |
| `[tiếng: gõ cửa]` | Chèn một hiệu ứng âm thanh |
| `[nền: mưa]` | Âm thanh nền, tới khi gặp `[nền: tắt]` |
| `câu gốc // bản dịch` | Hiện song ngữ |
| `# Tên chương` hoặc `Chương 1` | Bắt đầu một chương |

Nút **Chèn** có sẵn các thẻ này, không cần nhớ.

<details>
<summary><b>Phím tắt</b></summary>

| Phím | Việc |
| --- | --- |
| <kbd>Space</kbd> | Nghe hoặc dừng |
| <kbd>←</kbd> <kbd>→</kbd> | Câu trước, câu sau |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Nghe từ câu đang đặt con trỏ |

</details>

## Giọng đọc

| Ngôn ngữ | Số giọng | Model |
| --- | :---: | --- |
| Tiếng Việt (Bắc, Nam) | 6 | [Bambu Breeze](https://huggingface.co/Achilles822/bambu-breeze) |
| Tiếng Anh (Anh, Mỹ) | 6 | [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) |
| Tây Ban Nha, Ý, Bồ Đào Nha, Hindi | 2 mỗi tiếng | Kokoro-82M |
| Pháp | 1 | Kokoro-82M |

Bài mẫu đầu tiên nghe được ngay. Lần đầu tạo giọng mới, ứng dụng hỏi trước rồi tải model về trình duyệt:
khoảng 325 MB cho tiếng Việt, 92 đến 110 MB cho các tiếng khác. Những lần sau không phải tải lại.

## Riêng tư

- Giọng được tạo ngay trên máy bạn. Không có server nào nhận kịch bản, bản thu, nhạc hay ảnh.
- Model được tải từ Hugging Face.
- Nút **Báo lỗi qua Telegram** chỉ kèm thông tin trình duyệt và lỗi, không kèm kịch bản.

## Chạy thử

Cần [Node.js](https://nodejs.org) 22.18 trở lên. Mọi lệnh chạy trong thư mục `web`.

```sh
git clone https://github.com/Lolisuki18/script-aloud.git
cd script-aloud/web
npm install
npm run dev
```

Mở <http://localhost:3000>. Trước khi gửi thay đổi:

```sh
npm test
npm run lint
npm run build
```

## Đưa lên Vercel

1. Import repo vào Vercel.
2. Đặt **Root Directory** là `web`.
3. Bấm **Deploy**. Không cần biến môi trường.

Sơ đồ trang (`/sitemap.xml`) và ảnh xem trước tự lấy tên miền chính của dự án.

## Cách hoạt động

```mermaid
flowchart LR
  A[Kịch bản] --> B[Tách câu và vai]
  B --> C[Tạo giọng từng câu<br>WebAssembly]
  C --> D[Xếp theo thời gian]
  D --> E[Trình phát]
  D --> F[MP3, WAV, SRT, MP4]
```

Viết bằng Next.js, React và Tailwind CSS. Model chạy bằng ONNX Runtime Web trong một Web Worker.

<details>
<summary><b>Các tệp chính trong <code>web/lib</code></b></summary>

| Tệp | Việc |
| --- | --- |
| `script.ts` | Tách kịch bản thành câu và vai |
| `casting.ts` | Tự phân vai, đoán ngôn ngữ và giọng nam/nữ |
| `saved.ts` | Lưu bài và nhân vật dùng chung |
| `requests.ts` | Tính xem mỗi câu cần tạo gì |
| `tts.worker.ts` | Tải model và tạo giọng |
| `vi.ts` | Đổi chữ tiếng Việt thành mã âm cho Bambu |
| `clips.ts` | Lưu giọng đã tạo, tối đa 500 MB, bỏ bản cũ nhất. Bản tự thu luôn được giữ |
| `import.ts`, `epub.ts` | Đọc tệp Word, phụ đề và sách |
| `media.ts` | Lưu nhạc và ảnh |
| `storage.ts` | Tìm bản tự thu không còn trong bài nào |
| `timeline.ts` | Xếp các câu theo thời gian, dùng chung cho trình phát, tệp xuất, phụ đề và video |
| `engine.ts` | Phát từng câu ngay khi có |
| `sounds.ts` | Tạo hiệu ứng âm thanh |
| `video.ts` | Vẽ và ghép video bằng WebCodecs |
| `batch.ts` | Tạo nhiều bài một lượt |
| `share.ts`, `backup.ts` | Link chia sẻ và bản sao lưu |
| `en.ts` | Bản dịch giao diện |

</details>

<details>
<summary><b>Khi sửa code</b></summary>

- Giao diện viết tiếng Việt qua `t("…")`, bản tiếng Anh nằm trong `web/lib/en.ts`. Kiểm thử sẽ báo nếu thiếu.
- `web/public/samples` là câu nghe thử của từng giọng, thu từ chính ứng dụng. Thêm giọng mới thì thêm tệp cùng tên.
- `web/public/demo` là các câu của bài mẫu đầu tiên. Đổi bài mẫu thì phải tạo lại, kiểm thử sẽ báo tệp nào thiếu.
- `tools/build_vi_table.py` tạo lại `vi-syllables.json`, `vocab.json` và các tệp giọng Việt trong `web/public`.

</details>

## Liên hệ

Góp ý hoặc báo lỗi: [Telegram @LOLISUKI18](https://t.me/LOLISUKI18) hoặc [GitHub Issues](https://github.com/Lolisuki18/script-aloud/issues).

## Giấy phép

Copyright (C) 2026 Lolisuki18

ScriptAloud là phần mềm mã nguồn mở theo [GPL-3.0](LICENSE) hoặc bản mới hơn. Bạn được dùng, sửa, chia sẻ và
kinh doanh. Nếu phát hành bản đã sửa, kể cả đưa lên một trang web, bạn phải công khai mã nguồn theo cùng giấy phép.
Phần mềm không kèm bảo hành.

> [!NOTE]
> Âm thanh, phụ đề và video bạn tạo ra không bị GPL ràng buộc.

<details>
<summary><b>Thành phần của bên khác</b></summary>

ScriptAloud dùng GPL vì có `espeak-ng` bên trong. Các thành phần khác giữ giấy phép riêng:

| Thành phần | Dùng để | Giấy phép |
| --- | --- | --- |
| [Bambu Breeze](https://huggingface.co/Achilles822/bambu-breeze) | Giọng tiếng Việt | Apache-2.0 |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M), [bản ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) | Giọng các tiếng khác | Apache-2.0 |
| [espeak-ng](https://github.com/espeak-ng/espeak-ng) | Đổi chữ thành âm | GPL-3.0 hoặc mới hơn |
| [phonemizer](https://www.npmjs.com/package/phonemizer) | Đổi chữ tiếng Anh thành âm | Apache-2.0, bên trong có espeak-ng |
| [@breezystack/lamejs](https://www.npmjs.com/package/@breezystack/lamejs) | Xuất MP3 | LGPL-3.0 |
| [mediabunny](https://www.npmjs.com/package/mediabunny) | Xuất video | MPL-2.0 |
| [onnxruntime-web](https://www.npmjs.com/package/onnxruntime-web), Next.js, React | Chạy model, giao diện | MIT |
| [lucide-react](https://www.npmjs.com/package/lucide-react) | Icon | ISC |

</details>
