# Frame VL H5 · 🕊 Khinh công nâng cao

Mở rộng `kcJump` (`src/js/puppet/qinggong.js`, A3). Mở: nút 🕊 Khinh công… (hàng Cử chỉ), Menu → Nhân vật → Khinh công + đạo cụ, 🔎 "lộn người", "tung cước".

## Kiểu bay (`KC_KINDS`, thêm kiểu = 1 dòng)
| Kiểu | Quãng (× bề ngang khung) | Cao (× người) | Riêng |
|---|---|---|---|
| 🕊 Bay tới | 0,25 | 0,35 | |
| ⬆ Nhảy thẳng lên | 0 | 0,55 | |
| ↩ Nhảy lùi | −0,2 | 0,3 | ngả ra sau 10° |
| 💨 Lướt ngang | 0,3 | 0,07 | ngả trước 14°, 4 hình bay |
| ➡ Lao tới | 0,32 | 0,16 | ngả trước 28°, đáp rồi trượt |
| 🤸 Lộn người | 0,15 | 0,6 | 1 vòng 360° quanh giữa người |
| 🦶 Tung cước trên không | 0,2 | 0,45 | chân phía mặt duỗi ra trước ở giữa lúc bay |
| 💥 Bị đánh bay | −0,3 | 0,22 | ngả ra sau 32°, đáp rồi trượt |

- Hướng mặt → / ← trong hộp thoại (`dir`). Chạm lên hình = chỗ đáp riêng (đè quãng mặc định).
- Pha: nhún (hông hạ, tay vung ra sau) → bay (đường cong, `q.gh` = cao trên sàn nên bóng nằm ở sàn, chân co, tay giang lên) → đáp (khuỵu, tay đưa ra trước) → [trượt `KC_SL` = 3 hình, chậm dần] → đứng lên.
- ☑ Đáp rồi trượt: trượt tiếp theo hướng bay.
- ☑ 🎥 Camera theo (`kcCamFollow`, mặc định tắt để camera có sẵn không bị đổi): mỗi frame giữ cả người + lề 6% trong khung (dời, lùi zoom nếu cần, không dưới 1×), key `smooth` nối tiếp như 🎯 Camera bám; frame sau đoạn = key `cut` giữ chỗ cuối. Người ra ngoài cả khung hình (zoom 1×) thì báo ⚠.
- Cả cú nhảy = 1 bước hoàn tác.

## Kiểm tra (`tests/test_vl_h5.py`)
Với cả 8 kiểu: 1 bước hoàn tác; có độ cao trên sàn chỉ khi bay; đỉnh ở giữa; chân đáp đúng chỗ ≤ 2 px; hông hạ khi nhún + khi đáp (> 4% chiều cao); chân co + tay giang khi bay; đứng lên lại. Riêng: thẳng lên đáp tại chỗ, lùi đáp phía sau, lướt thấp hơn, lộn đủ vòng một chiều, tung cước chân duỗi ≥ 0,75 × chân, lao tới ngả trước / bị đánh bay ngả sau, trượt theo hướng bay; độ cao và số hình bay chỉnh được; camera zoom 2× + nhảy cao: tắt camera theo thì đầu ra ngoài khung, bật thì cả người trong khung mọi frame.

## Chưa làm
- Đạp tường / đạp cành cây / đổi hướng giữa không trung: hiện ghép bằng 2 lần nhảy nối nhau (lần 2 bắt đầu ở frame đáp của lần 1); chưa có điểm tựa giữa không.
- Nhân vật mẫu nhìn chính diện nên cú tung cước nhìn ngắn hơn trên hình; nhân vật vẽ nghiêng sẽ rõ hơn.
