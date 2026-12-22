# ScriptAloud

Đọc kịch bản thành tiếng, ngay trong trình duyệt. Không cần server, kịch bản không rời khỏi máy người dùng.

- Tiếng Việt: [Bambu Breeze](https://huggingface.co/Achilles822/bambu-breeze)
- Tiếng Anh, Tây Ban Nha, Pháp, Ý, Bồ Đào Nha, Hindi: [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M)

## Làm được gì

- **Nhiều vai**: viết `Tên: lời thoại`, hoặc dán đoạn chat, truyện, kịch bản rồi bấm **Tự phân vai**.
- **Một giọng**: dán đoạn văn bất kỳ, một giọng đọc hết.
- `[nghỉ 2s]` để dừng lâu hơn, cách đọc riêng cho tên và từ viết tắt, nhạc nền tự nhỏ khi có người nói.
- Xuất MP3, WAV và phụ đề SRT. Bài đang làm được lưu trong trình duyệt.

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
- `web/lib/vi.ts` đổi chữ tiếng Việt thành mã âm cho Bambu.
- `web/lib/tts.worker.ts` tải model từ Hugging Face và chạy bằng WebAssembly.
- `tools/build_vi_table.py` tạo lại `vi-syllables.json`, `vocab.json` và các tệp giọng Việt trong `web/public`.

## Giấy phép cần lưu ý

`phonemizer` và `espeak-ng` theo GPL-3.0, `@breezystack/lamejs` theo LGPL-3.0. Hãy xem kỹ hai giấy phép này trước khi
phát hành bản đóng mã nguồn.
