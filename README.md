# ScriptAloud

Đọc kịch bản thành tiếng, ngay trong trình duyệt. Không cần server, kịch bản không rời khỏi máy người dùng.

- Tiếng Việt: [Bambu Breeze](https://huggingface.co/Achilles822/bambu-breeze)
- Tiếng Anh, Tây Ban Nha, Pháp, Ý, Bồ Đào Nha, Hindi: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)

## Làm được gì

- **Nhiều vai**: viết `Tên: lời thoại`, hoặc dán đoạn chat, truyện, kịch bản rồi bấm **Tự phân vai**.
- **Một giọng**: dán đoạn văn bất kỳ, một giọng đọc hết.
- Chỉnh từng câu bằng `[chậm]`, `[nhanh]`, `[to]`, `[nhỏ]`, `[nghỉ 2s]`. Hiệu lực tới hết dòng hoặc tới `[thường]`.
- 12 hiệu ứng âm thanh, ví dụ `[tiếng: mưa]`. Âm thanh do ứng dụng tự tạo, không dùng bản thu của ai.
- Âm thanh nền dưới lời đọc bằng `[nền: mưa]`, tới khi gặp `[nền: tắt]`.
- Sắp xếp lại câu bằng kéo thả hoặc phím mũi tên.
- Nhạc nền, ảnh nền, ảnh từng vai được lưu cùng bài. **Tập tiếp theo** mở bài mới với cùng giọng, nhạc và ảnh.
- Khi có lỗi bất ngờ, nút **Báo lỗi qua Telegram** chép sẵn thông tin trình duyệt và lỗi, không kèm kịch bản.
- **Bài mẫu** có sẵn 7 kịch bản: truyện kể, podcast, học ngoại ngữ, cổ tích, quảng cáo, chuyện ma, thư giãn.
- Bài mẫu đầu tiên nghe được ngay. Ứng dụng hỏi trước khi tải bộ giọng lần đầu.
- Bấm vào tên nhân vật trong kịch bản để đổi giọng ngay tại chỗ, nghe thử bằng câu mẫu hoặc câu của chính nhân vật.
- Đổi tên nhân vật một lần cho cả bài, thêm câu thoại bằng một chạm, thẻ hiệu ứng có nền riêng. Xóa nhầm bài thì bấm **Hoàn tác**.
- Tự thu giọng cho một vai bằng micro, các vai còn lại do máy đọc.
- Cách đọc riêng cho tên và từ viết tắt, nhạc nền tự nhỏ khi có người nói.
- Nghe ngay khi đang tạo, bấm vào câu bất kỳ để nghe từ đó.
- Mở tệp `.txt`, `.docx`, `.srt`. Lưu nhiều bài và cả giọng đã tạo trong trình duyệt.
- Sao lưu tất cả bài, bản tự thu, nhạc và ảnh thành một tệp `.zip`, chia sẻ bài bằng link (nội dung nằm trong link, không qua server).
- Học ngoại ngữ: lặp câu, chừa thời gian nói theo, đọc chậm, viết `câu gốc // bản dịch` để hiện song ngữ.
- Xuất MP3, WAV, phụ đề SRT, video MP4 dọc hoặc ngang (ba kiểu chữ, ảnh nền, ảnh từng vai), riêng từng vai, riêng từng chương.
- Giao diện tiếng Việt (`/`) và tiếng Anh (`/en`).
- Nền sáng/tối, phím tắt, cài như ứng dụng và dùng khi mất mạng.

## Chạy thử

```sh
cd web
npm install
npm run dev
npm test
```

## Đưa lên Vercel

Import repo và đặt **Root Directory** là `web`. Không cần biến môi trường.
Sơ đồ trang (`/sitemap.xml`) và ảnh xem trước tự lấy tên miền chính của dự án trên Vercel.

## Cách hoạt động

- `web/lib/script.ts` tách kịch bản thành câu và vai.
- `web/lib/casting.ts` tự phân vai, đoán ngôn ngữ và giọng nam/nữ.
- `web/lib/timeline.ts` xếp các câu theo thời gian. Trình phát, tệp xuất, phụ đề và video đều dùng chung.
- `web/lib/engine.ts` phát từng câu ngay khi có. `web/lib/clips.ts` lưu giọng đã tạo (tối đa 500 MB, bỏ bản cũ nhất).
- `web/lib/video.ts` vẽ và ghép video bằng WebCodecs.
- `web/lib/sounds.ts` tạo hiệu ứng âm thanh. `web/lib/share.ts` và `web/lib/backup.ts` lo link chia sẻ và bản sao lưu.
- `web/lib/en.ts` là bản dịch giao diện. Trong code viết tiếng Việt qua `t("…")`, kiểm thử sẽ báo nếu thiếu bản tiếng Anh.
- `web/lib/vi.ts` đổi chữ tiếng Việt thành mã âm cho Bambu.
- `web/lib/tts.worker.ts` tải model từ Hugging Face và chạy bằng WebAssembly.
- `web/public/samples` là câu nghe thử của từng giọng, thu từ chính ứng dụng. Thêm giọng mới thì thêm tệp cùng tên.
- `web/public/demo` là các câu của bài mẫu đầu tiên, tạo sẵn từ chính ứng dụng. Đổi bài mẫu thì phải tạo lại, kiểm thử sẽ báo tệp nào thiếu.
- `tools/build_vi_table.py` tạo lại `vi-syllables.json`, `vocab.json` và các tệp giọng Việt trong `web/public`.

## Giấy phép

Copyright (C) 2026 Lolisuki18

ScriptAloud là phần mềm mã nguồn mở theo [GPL-3.0](LICENSE) hoặc bản mới hơn. Bạn được dùng, sửa, chia sẻ và
kinh doanh. Nếu phát hành bản đã sửa, kể cả đưa lên một trang web, bạn phải công khai mã nguồn theo cùng giấy phép.
Phần mềm không kèm bảo hành.

Âm thanh, phụ đề và video bạn tạo ra không bị GPL ràng buộc.

ScriptAloud dùng GPL vì có `espeak-ng` bên trong. Các thành phần của bên khác giữ giấy phép riêng:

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
