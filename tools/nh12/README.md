# Frame Studio • NH12
Trên Windows, cài Python 3.11 x64 kèm Python Launcher. Giải nén gói riêng, chạy Mo-Frame.cmd rồi giữ cửa sổ mở. Lần đầu cần Internet để tải thư viện và mô hình. Khi chạy từ mã nguồn, sao chép server.py và Mo-Frame.cmd ra thư mục riêng cùng ref.wav (giọng được phép sử dụng, 3–8 giây). Để chạy bản cục bộ, dùng python tools/build.py và sao chép cả dist vào đó. Không đăng ref.wav lên GitHub.

Trong Studio → Kịch bản → Bảng thoại theo cảnh, chọn Tự gọi NH12 khi dựng. Bản cục bộ bật sẵn. Lựa chọn được nhớ theo trình duyệt và địa chỉ. Dựng vào cảnh sẽ tạo giọng cho lời chưa gán và cập nhật các đoạn NH12. Bản thu khác được giữ nguyên. Dùng nút NH12 ở mỗi câu để nghe thử trước. Tối đa 400 ký tự/câu. Nếu thiếu thời gian, tăng độ dài cảnh hoặc rút ngắn lời. Giọng chạy CPU, tốc độ 1,2× và cao hơn nửa cung.

Dự án trên GitHub Pages và bản cục bộ lưu riêng. Sao lưu dự án rồi nhập vào bản cục bộ nếu cần. Sau khi Pages có tích hợp, có thể dùng trực tiếp trên cùng PC, cho phép truy cập mạng cục bộ khi trình duyệt hỏi. Dịch vụ chỉ nghe tại 127.0.0.1:17812 và nhận yêu cầu từ chính nó hoặc https://quanace11.github.io. Đóng cửa sổ máy chủ để dừng.
