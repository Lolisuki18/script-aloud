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

/** `about` says what the sample shows. */
type Sample = { about: string; work: Partial<Work> & { script: string } };

const SAMPLES: Record<"vi" | "en", Record<string, Sample>> = {
  vi: {
    "Truyện kể": {
      about: "Có chương, người kể và tiếng sóng nền.",
      work: {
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
    },
    Podcast: {
      about: "Hai người dẫn trò chuyện.",
      work: {
        script: `Minh: Chào mừng các bạn đến với Chuyện Buổi Sáng. Mình là Minh.
Hà: Còn mình là Hà. Hôm nay tụi mình nói về một thói quen rất nhỏ: dậy sớm hơn 30 phút.
Minh: Nghe thì dễ, mà sáng nào mình cũng thua cái chăn.
Hà: Bí quyết là đặt điện thoại thật xa giường. [tiếng: điện thoại] Muốn tắt chuông thì phải đứng dậy.
Minh: Ác thật đấy! Nhưng để mai mình thử.`,
      },
    },
    "Học tiếng Anh": {
      about: "Đọc hai lần, có bản dịch và chỗ nghỉ để nói theo.",
      work: {
        script: `Anna: Good morning! What can I get for you? // Chào buổi sáng! Tôi có thể lấy gì cho bạn?
Ben: I would like a cup of coffee, please. // Cho tôi một tách cà phê nhé.
Anna: Would you like milk or sugar? // Bạn có muốn thêm sữa hay đường không?
Ben: Just a little milk. How much is it? // Một chút sữa thôi. Bao nhiêu tiền vậy?
Anna: That is three dollars. // Ba đô la ạ.`,
        study: { repeat: 2, shadow: true, slow: false },
      },
    },
    "Cổ tích": {
      about: "Rùa và Thỏ, mỗi vai một tốc độ riêng.",
      work: {
        script: `Ngày xưa, trong khu rừng nọ có một chú Thỏ chạy rất nhanh và hay khoe khoang.
Thỏ: Này Rùa, cậu đi chậm thế thì bao giờ mới về đến nhà?
Rùa: Tớ chậm, nhưng tớ không bỏ cuộc. Hay là mình chạy thi nhé?
Thỏ: [to] Thi với cậu ư? Được thôi!
[tiếng: chuông]
Thỏ phóng vút đi. Được nửa đường, chú nằm xuống gốc cây ngủ một giấc.
Rùa: [nhỏ] Cứ từng bước một, từng bước một.
[tiếng: vỗ tay]
Khi Thỏ giật mình tỉnh dậy, Rùa đã đứng ở vạch đích.
Thỏ: Tớ thua rồi. Lần sau tớ sẽ không coi thường ai nữa.`,
        edits: { Rùa: { speed: 0.8 }, Thỏ: { speed: 1.2 } },
      },
    },
    "Quảng cáo ngắn": {
      about: "Khoảng 20 giây, hợp làm video dọc.",
      work: {
        script: `Mai: [tiếng: đồng hồ] Ba giờ chiều rồi, buồn ngủ quá!
Tuấn: Làm ly cà phê không? Quán dưới nhà mới mở đấy.
[tiếng: chuông cửa]
Mai: [to] Ôi, thơm quá!
Cà phê Góc Phố. Rang mới mỗi sáng, giao tận nơi trong 15 phút.
Tuấn: Tuần này mua một tặng một nhé!`,
      },
    },
    "Chuyện ma": {
      about: "Tiếng gió, bước chân và những khoảng lặng.",
      work: {
        script: `[nền: gió]
[chậm] Căn nhà cuối xóm đã bỏ trống mười năm nay.
Huy: [nhỏ] Cậu có nghe thấy gì không?
Linh: Chắc là gió thôi. Đi tiếp đi.
[tiếng: bước chân]
Huy: Khoan đã. Tụi mình đứng yên rồi mà, sao vẫn còn tiếng bước chân?
[nghỉ 2s]
[tiếng: gõ cửa]
Linh: [nhỏ] Đừng mở cửa.
[tiếng: tim đập]
[chậm] Nhưng cánh cửa đã tự mở ra từ lúc nào.`,
      },
    },
    "Thư giãn": {
      about: "Một giọng đọc chậm trên nền tiếng mưa.",
      work: {
        script: `[nền: mưa]
[chậm] Hãy tìm một chỗ ngồi thật thoải mái, và nhắm mắt lại.
[nghỉ 2s]
[chậm] Hít vào thật sâu. [nghỉ 3s] Rồi thở ra thật chậm. [nghỉ 3s]
[chậm] Lắng nghe tiếng mưa ngoài kia. Bạn không cần phải làm gì cả.
[nghỉ 2s]
[chậm] Thả lỏng đôi vai, và để ngày hôm nay trôi qua nhẹ nhàng.`,
      },
    },
  },
  en: {
    Story: {
      about: "Chapters, a narrator and waves in the background.",
      work: {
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
    },
    Podcast: {
      about: "Two hosts talking.",
      work: {
        script: `Michael: Welcome to Morning Stories. I'm Michael.
Bella: And I'm Bella. Today we talk about a very small habit: getting up thirty minutes earlier.
Michael: It sounds easy, but every morning my blanket wins.
Bella: The secret is to leave your phone far from the bed. [sound: phone] To turn it off, you have to stand up.
Michael: That's cruel! But I'll try it tomorrow.`,
      },
    },
    "Learn Vietnamese": {
      about: "Read twice, with translations and time to repeat.",
      work: {
        script: `Lan: Chào anh! Anh dùng gì ạ? // Hello! What would you like?
Nam: Cho anh một ly cà phê sữa đá nhé. // An iced milk coffee, please.
Lan: Anh có muốn thêm đường không? // Would you like extra sugar?
Nam: Không, cảm ơn em. Bao nhiêu tiền vậy? // No, thank you. How much is it?
Lan: Dạ, ba mươi nghìn ạ. // Thirty thousand, please.`,
        study: { repeat: 2, shadow: true, slow: false },
      },
    },
    "Fairy tale": {
      about: "The Tortoise and the Hare, each at their own speed.",
      work: {
        script: `Once upon a time there was a hare who ran very fast, and never stopped talking about it.
Hare: Hey, Tortoise! At that speed, will you ever get home?
Tortoise: I am slow, but I don't give up. Shall we have a race?
Hare: [loud] A race with you? Of course!
[sound: bell]
The hare shot away. Halfway there, he lay down under a tree and fell asleep.
Tortoise: [quiet] One step at a time. One step at a time.
[sound: applause]
When the hare woke up, the tortoise was already at the finish line.
Hare: I lost. I will never laugh at anyone again.`,
        edits: { Tortoise: { speed: 0.8 }, Hare: { speed: 1.2 } },
      },
    },
    "Short ad": {
      about: "About 20 seconds, made for vertical video.",
      work: {
        script: `Emma: [sound: clock] Three in the afternoon, and I can't keep my eyes open.
Jack: Coffee? There's a new place downstairs.
[sound: doorbell]
Emma: [loud] Oh, that smells amazing!
Corner Coffee. Roasted every morning, at your door in fifteen minutes.
Jack: And this week, buy one and get one free!`,
      },
    },
    "Ghost story": {
      about: "Wind, footsteps and long silences.",
      work: {
        script: `[background: wind]
[slow] The house at the end of the lane had been empty for ten years.
Tom: [quiet] Did you hear that?
Lucy: It's only the wind. Keep going.
[sound: footsteps]
Tom: Wait. We are standing still, so whose footsteps are those?
[pause 2s]
[sound: knock]
Lucy: [quiet] Don't open the door.
[sound: heartbeat]
[slow] But the door was already open.`,
      },
    },
    Relax: {
      about: "One slow voice over the sound of rain.",
      work: {
        script: `[background: rain]
[slow] Find a comfortable place to sit, and close your eyes.
[pause 2s]
[slow] Breathe in deeply. [pause 3s] And breathe out slowly. [pause 3s]
[slow] Listen to the rain outside. There is nothing you need to do.
[pause 2s]
[slow] Let your shoulders drop, and let the day go.`,
      },
    },
  },
};

export const firstScript = (): Work => ({ ...EMPTY, script: CAFE[uiLang()] });
export const samples = () => SAMPLES[uiLang()];
