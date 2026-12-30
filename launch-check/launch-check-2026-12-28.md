# Launch check - ScriptAloud - 2026-12-28

> Not legal advice. Checks follow: VN Law 91/2025/QH15 + Decree 356/2025, Advertising Law 75/2025 + Decree 342/2025, GDPR/ePrivacy, CCPA/CPRA (see references/legal-basis.md, last verified 2026-12-20).

Commit: b1f9bdd · Branch: Update/V1 · Uncommitted changes: no
Site type: app (miễn phí, không bán hàng) · Personal data: no (không thấy trang tự thu thập) · Visitors: chủ dự án chưa nêu, xét Việt Nam, EU/UK và California · Runtime: bản build chạy trên máy, `http://localhost:3060` và `http://127.0.0.1:3060`, trình duyệt trong ứng dụng Claude. Chưa kiểm trang trên Vercel.

## Summary

Pass 4 · Fail 3 (Blockers 2, Advisories 1) · Needs human 4 · N-A 9

## Items

| # | Item | Status | Evidence | Fix |
|---|------|--------|----------|-----|
| 1 | Privacy policy | Fail | `/privacy`, `/en/privacy`, `/chinh-sach-bao-mat` trả 404. Trang chủ chỉ có 3 link: ngôn ngữ, Telegram, GitHub. FAQ có một câu về kịch bản (`web/app/site.tsx:37`, `:59`) nhưng không phải chính sách | Thêm trang tiếng Việt và tiếng Anh, có link ở cuối trang |
| 2 | Terms of use | Fail | `/terms`, `/en/terms` trả 404. Chỉ có link giấy phép GPL-3.0 của mã nguồn (`web/app/studio.tsx:612`) | Thêm trang điều khoản ngắn, có link ở cuối trang |
| 3 | Cookie policy | N-A | Không dùng cookie: tìm `document.cookie`, `cookies(`, `Set-Cookie` trong code không có kết quả, `document.cookie` rỗng ở `127.0.0.1:3060`. Chỉ lưu dữ liệu cần cho ứng dụng trong trình duyệt | Nêu phần lưu trong trình duyệt ở trang riêng tư |
| 4 | Refund policy | N-A | Không bán hàng, không có dịch vụ trả phí (`web/app/site.tsx:36`) | |
| 5 | Only necessary data | N-A | Không có `<form` nào trong `web/app`. Các ô nhập chỉ dùng trong ứng dụng, code không gửi nội dung đi | |
| 6 | Consent checkbox | N-A | Không có biểu mẫu thu dữ liệu cá nhân | |
| 7 | Purpose stated | N-A | Như mục 6 | |
| 8 | Request deletion | N-A | Không có dữ liệu ở phía máy chủ của ứng dụng. Người dùng tự xóa bài và dọn dung lượng ngay trong ứng dụng | |
| 9 | Third-party tracking disclosed | N-A | Tìm tên các công cụ theo dõi phổ biến trong `web/app`, `web/lib`, `web/package.json`: không có. Lần mở đầu: 29 yêu cầu, 0 tới bên thứ ba | Xem gợi ý A |
| 10 | Image licences | Needs human | 8 tệp ảnh và 33 tệp MP3 trong repo. Không thấy tên kho ảnh. Trang không có thẻ `<img>` | Xác nhận nguồn, xem phần Needs human |
| 11 | No fake reviews | N-A | Không có đánh giá hay lời chứng thực trong code hoặc trên trang | |
| 12 | No superlatives | Pass | Tìm "số 1", "tốt nhất", "hàng đầu", "best"… trong nội dung trang và bản dịch. "Tốt nhất" (`web/app/site.tsx:41`) và "best" (`:63`, `web/lib/en.ts:136`) chỉ là lời khuyên về thiết bị và Wi-Fi | |
| 13 | Real business information | Needs human | Có Telegram `@LOLISUKI18` (`web/lib/report.ts:3`) và GitHub `Lolisuki18` (`web/app/studio.tsx:612`). Không có tên người chịu trách nhiệm hay email | Xác nhận hai kênh này đúng và có người trả lời |
| 14 | Alt text | Pass | 0 thẻ `<img>` trên trang. Hình xem trước video có `aria-label` (`web/app/video-look.tsx:45`) | |
| 15 | Contrast | Fail | Màu chữ chính đạt từ 5,12:1 trở lên ở cả nền sáng và tối. Riêng tên bài gợi ý khi con trỏ đang ở trong ô chỉ khoảng 2,2:1 (sáng) và 2,7:1 (tối), từ `focus:placeholder:text-faded/50` (`web/app/studio.tsx:343`) | Dùng `/80` hoặc đậm hơn rồi đo lại, hoặc chấp nhận vì chỉ là chữ gợi ý |
| 16 | Forms usable by keyboard | Pass | Kiểm nhẹ: nhấn Tab 9 lần tới nút Thêm, viền chọn hiện rõ. Không có `tabindex` dương. Mọi nút, link, ô nhập đều có tên | |
| 17 | Buttons name the action | Pass | Không có nút trống tên trên trang chủ. Không có "Click here", "Bấm vào đây", "Xem thêm" | |
| 18 | Banner blocks tracking | N-A | Không có công cụ theo dõi và không có cookie, nên không cần banner. Bằng chứng ở mục 3 và 9 | |
| 19 | Law of the region | Needs human | Việt Nam, EU/UK: phần còn thiếu nằm ở mục 1. California: luật chỉ áp dụng khi vượt ngưỡng doanh thu hoặc số người dùng, nhiều khả năng chưa tới | Xác nhận khu vực người dùng và cấu hình Vercel |
| 20 | Re-check after updates | Needs human | Chưa có báo cáo cũ | Chạy lại sau mỗi bản cập nhật lớn |

## BLOCKERS (fix before public)

1. #1 Privacy policy - trang xin quyền micro, lưu bản thu trong trình duyệt và tải tệp từ Hugging Face, nhưng không có trang nào giải thích - fix: thêm trang riêng tư hai ngôn ngữ và link ở cuối trang.
2. #2 Terms of use - chưa có điều khoản cho người dùng trang, giấy phép GPL chỉ nói về mã nguồn - fix: thêm trang ngắn về cách dùng, trách nhiệm với nội dung và giọng tự thu, và việc không bảo hành.

## ADVISORIES

1. #15 Contrast - chữ gợi ý tên bài khi đang gõ hơi mờ - fix: tăng độ đậm.

Gợi ý thêm, không tính vào 20 mục:

- A. Hộp thoại hỏi tải bộ giọng (`web/app/workspace.tsx:304`) không nói tệp đến từ Hugging Face. Khi tải, Hugging Face thấy địa chỉ IP của người dùng. Nên nêu tên trong hộp thoại hoặc trang riêng tư.

## Needs human

- #10 Nguồn ảnh và âm thanh: xác nhận logo, icon và 2 ảnh xem trước là tự làm. 2 ảnh trong `docs/` là ảnh chụp ứng dụng. README ghi 33 tệp MP3 được tạo từ chính ứng dụng.
- #13 Thông tin chủ trang: [Cần bổ sung: tên hoặc biệt danh muốn công khai, email liên hệ nếu có].
- #19 Khu vực và máy chủ: [Cần bổ sung: người dùng chủ yếu ở đâu]. Kiểm tra trong Vercel xem Web Analytics và Speed Insights có đang bật không.
- #20 Chạy lại sau mỗi bản cập nhật lớn.
- Nội dung trang riêng tư và điều khoản khi viết xong: chủ dự án hoặc luật sư cần đọc lại.

## Not checked

- Trang đang chạy trên Vercel: chưa có link. Cấu hình, nhật ký truy cập và tập lệnh Vercel có thể tự thêm đều chưa xem.
- Yêu cầu mạng khi tải bộ giọng thật, thu âm và xuất video. Phần gọi Hugging Face được đọc từ code (`web/lib/model-files.ts:6-7`).
- Tương phản trong các hộp thoại, thanh phát và video xuất ra. Trình đọc màn hình. Điện thoại thật.
- Nội dung giấy phép của Bambu Breeze và Kokoro trên trang gốc.
- Bảo mật (dùng `security-reviewer`) và kiểm tra WCAG đầy đủ (dùng `qa-accessibility-auditor`).

Ghi chú: ở `localhost:3060` có cookie `__stripe_mid`. Cookie này không thuộc ScriptAloud: repo không có Stripe, và mở qua `127.0.0.1:3060` thì không có cookie nào. Cookie của `localhost` dùng chung cho mọi cổng.

## Re-run (item 20)

Previous report: none
- New: n/a
- Regressed (Pass to Fail): n/a
- Fixed: n/a
- Unchanged: n/a
- Commits between the reports: n/a
