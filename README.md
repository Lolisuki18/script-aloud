# ScriptAloud

Đọc kịch bản thành tiếng, ngay trong trình duyệt. Không cần server, kịch bản không rời khỏi máy người dùng.

- Tiếng Việt: [Bambu Breeze](https://huggingface.co/Achilles822/bambu-breeze)
- Tiếng Anh, Tây Ban Nha, Pháp, Ý, Bồ Đào Nha, Hindi: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)

## Làm được gì

- **Nhiều vai**: viết `Tên: lời thoại`, hoặc dán đoạn chat, truyện, kịch bản rồi bấm **Tự phân vai**.
- **Một giọng**: dán đoạn văn bất kỳ, một giọng đọc hết.
- `[nghỉ 2s]` để dừng lâu hơn, cách đọc riêng cho tên và từ viết tắt, nhạc nền tự nhỏ khi có người nói.
- Nghe ngay khi đang tạo, bấm vào câu bất kỳ để nghe từ đó.
- Mở tệp `.txt`, `.docx`, `.srt`. Lưu nhiều bài và cả giọng đã tạo trong trình duyệt.
- Học ngoại ngữ: lặp câu, chừa thời gian nói theo, đọc chậm, viết `câu gốc // bản dịch` để hiện song ngữ.
- Xuất MP3, WAV, phụ đề SRT, video MP4 dọc hoặc ngang, riêng từng vai, riêng từng chương.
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

## Cách hoạt động

- `web/lib/script.ts` tách kịch bản thành câu và vai.
- `web/lib/casting.ts` tự phân vai, đoán ngôn ngữ và giọng nam/nữ.
- `web/lib/timeline.ts` xếp các câu theo thời gian. Trình phát, tệp xuất, phụ đề và video đều dùng chung.
- `web/lib/engine.ts` phát từng câu ngay khi có. `web/lib/clips.ts` lưu giọng đã tạo (tối đa 500 MB, bỏ bản cũ nhất).
- `web/lib/video.ts` vẽ và ghép video bằng WebCodecs.
- `web/lib/vi.ts` đổi chữ tiếng Việt thành mã âm cho Bambu.
- `web/lib/tts.worker.ts` tải model từ Hugging Face và chạy bằng WebAssembly.
- `web/public/samples` là câu nghe thử của từng giọng, thu từ chính ứng dụng. Thêm giọng mới thì thêm tệp cùng tên.
- `tools/build_vi_table.py` tạo lại `vi-syllables.json`, `vocab.json` và các tệp giọng Việt trong `web/public`.

## Giấy phép cần lưu ý

`phonemizer` và `espeak-ng` theo GPL-3.0, `@breezystack/lamejs` theo LGPL-3.0, `mediabunny` theo
MPL-2.0. Hãy xem kỹ các giấy phép này trước khi phát hành bản đóng mã nguồn.
