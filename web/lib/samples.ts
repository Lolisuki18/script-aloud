import { uiLang } from "./i18n.ts";
import { EMPTY, type Work } from "./saved.ts";

const CAFE = {
  vi: `Quán cà phê nhỏ, 7 giờ tối. Mưa vừa tạnh.

Lan: Anh đến muộn 15 phút rồi đấy nhé!
Nam: Anh xin lỗi, đường hôm nay đông quá. Em gọi gì chưa?
John: Excuse me, is this seat taken?
Lan: Dạ không, mời anh ngồi ạ.
John: Thank you! This place smells wonderful.`,
  en: `A small café, seven in the evening. The rain has just stopped.

Emma: You are fifteen minutes late!
John: I'm so sorry, the traffic was terrible. Have you ordered yet?
Carlos: Hola, ¿está libre esta silla?
Emma: Yes, please sit down.
Carlos: Thank you! This place smells wonderful.`,
};

const SAMPLES: Record<"vi" | "en", Record<string, Partial<Work>>> = {
  vi: {
    "Truyện kể": {
      script: `# Chương 1: Con đò cuối ngày

[nền: sóng biển]
Bến sông vắng tanh. Ông Tư buộc lại sợi dây chèo, ngó về phía con đường đất.
Bé Na: [to] Ông ơi, chờ con với!
Ông Tư: Từ từ thôi con, đò chưa chạy đâu.
[nghỉ 1s]
Con bé nhảy phóc lên mũi đò, tay ôm khư khư một chiếc hộp giấy.

# Chương 2: Chiếc hộp giấy

Ông Tư: Trong đó có gì mà con giữ kỹ vậy?
Bé Na: [nhỏ] Dạ, quà sinh nhật của ông đó!`,
    },
    Podcast: {
      script: `Minh: Chào mừng các bạn đến với Chuyện Buổi Sáng. Mình là Minh.
Hà: Còn mình là Hà. Hôm nay tụi mình nói về một thói quen rất nhỏ: dậy sớm hơn 30 phút.
Minh: Nghe thì dễ, mà sáng nào mình cũng thua cái chăn.
Hà: Bí quyết là đặt điện thoại thật xa giường. [tiếng: điện thoại] Muốn tắt chuông thì phải đứng dậy.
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
  },
  en: {
    Story: {
      script: `# Chapter 1: The last ferry

[background: waves]
The pier was empty. Old George tied up his rope and looked back at the dirt road.
Emma: [loud] Wait for me!
George: Take your time, we are not leaving yet.
[pause 1s]
The girl jumped on board, holding a small paper box with both hands.

# Chapter 2: The paper box

George: What is in there that you hold so tightly?
Emma: [quiet] It's your birthday present!`,
    },
    Podcast: {
      script: `Michael: Welcome to Morning Stories. I'm Michael.
Bella: And I'm Bella. Today we talk about a very small habit: getting up thirty minutes earlier.
Michael: It sounds easy, but every morning my blanket wins.
Bella: The secret is to leave your phone far from the bed. [sound: phone] To turn it off, you have to stand up.
Michael: That's cruel! But I'll try it tomorrow.`,
    },
    "Learn Vietnamese": {
      script: `Lan: Chào anh! Anh dùng gì ạ? // Hello! What would you like?
Nam: Cho anh một ly cà phê sữa đá nhé. // An iced milk coffee, please.
Lan: Anh có muốn thêm đường không? // Would you like extra sugar?
Nam: Không, cảm ơn em. Bao nhiêu tiền vậy? // No, thank you. How much is it?
Lan: Dạ, ba mươi nghìn ạ. // Thirty thousand, please.`,
      study: { repeat: 2, shadow: true, slow: false },
    },
  },
};

export const firstScript = (): Work => ({ ...EMPTY, script: CAFE[uiLang()] });
export const samples = () => SAMPLES[uiLang()];
