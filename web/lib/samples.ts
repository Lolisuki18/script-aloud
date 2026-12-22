import { EMPTY, type Work } from "./saved";

export const CAFE: Work = {
  ...EMPTY,
  script: `Quán cà phê nhỏ, 7 giờ tối. Mưa vừa tạnh.

Lan: Anh đến muộn 15 phút rồi đấy nhé!
Nam: Anh xin lỗi, đường hôm nay đông quá. Em gọi gì chưa?
John: Excuse me, is this seat taken?
Lan: Dạ không, mời anh ngồi ạ.
John: Thank you! This place smells wonderful.`,
};

export const SAMPLES: Record<string, Partial<Work>> = {
  "Truyện kể": {
    script: `# Chương 1: Con đò cuối ngày

Bến sông vắng tanh. Ông Tư buộc lại sợi dây chèo, ngó về phía con đường đất.
Bé Na: Ông ơi, chờ con với!
Ông Tư: Từ từ thôi con, đò chưa chạy đâu.
[nghỉ 1s]
Con bé nhảy phóc lên mũi đò, tay ôm khư khư một chiếc hộp giấy.

# Chương 2: Chiếc hộp giấy

Ông Tư: Trong đó có gì mà con giữ kỹ vậy?
Bé Na: Dạ, quà sinh nhật của ông đó!`,
  },
  Podcast: {
    script: `Minh: Chào mừng các bạn đến với Chuyện Buổi Sáng. Mình là Minh.
Hà: Còn mình là Hà. Hôm nay tụi mình nói về một thói quen rất nhỏ: dậy sớm hơn 30 phút.
Minh: Nghe thì dễ, mà sáng nào mình cũng thua cái chăn.
Hà: Bí quyết là đặt điện thoại thật xa giường. Muốn tắt chuông thì phải đứng dậy.
Minh: Ác thật đấy! Nhưng để mai mình thử.`,
  },
  "Học tiếng Anh": {
    script: `Anna: Good morning! What can I get for you? // Chào buổi sáng! Tôi có thể lấy gì cho bạn?
Ben: I would like a cup of coffee, please. // Cho tôi một tách cà phê nhé.
Anna: Would you like milk or sugar? // Bạn có muốn thêm sữa hay đường không?
Ben: Just a little milk. How much is it? // Một chút sữa thôi. Bao nhiêu tiền vậy?
Anna: That is three dollars. // Ba đô la ạ.`,
    study: { repeat: 2, shadow: true, slow: false },
  },
};
