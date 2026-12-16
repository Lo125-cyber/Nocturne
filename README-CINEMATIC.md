# Nocturne V3.4 — 4K 60 FPS + AI workflow

- Hàn Lập: 3840×2160, 60 FPS nội suy bằng FFmpeg, 8,5 giây, không tiếng; 6 khung hình cuối được giữ để bảo toàn thời lượng. Dùng clip nguồn 576p, lọc nhiễu nhẹ, Lanczos và tăng nét nhẹ. Không phải video AI hoặc 4K nguyên bản.
- Giữ nguyên giao diện và cấu hình Preserve Detail V3.3; Vương Lâm không đổi.
- Công cụ Real-ESRGAN tùy chọn: `tools/enhance_hanli_ai.py`. Xem `README-AI.md`. Chưa chạy mô hình AI vì không có GPU/trọng số; script đã kiểm tra cú pháp, chưa kiểm thử NCNN.
- Nội suy có thể tạo lỗi hình ảnh ở vùng chuyển động nhanh; nếu thiết bị phát chậm, dùng V3.3 30 FPS hoặc chạy script AI với `--fps 30`.

Các mục phía dưới là lịch sử phiên bản.

# Nocturne — Cinematic V3.2 / Hàn Lập 4K

## Cập nhật V3.2

- Video Hàn Lập được upscale từ clip V3.1 1024×576 lên 3840×2160 bằng Lanczos và tăng nét nhẹ, H.264 High, 30 FPS, 8,5 giây, không tiếng. Đây là 4K upscale, không phải chi tiết 4K nguyên bản hoặc AI super-resolution.
- Poster mở đầu và khung hình cuối được trích từ video 4K mới, độ phân giải 3840×2160.
- Không thay đổi mã nguồn React/Three.js, timeline, Reader hoặc video Vương Lâm. Video 4K cần thiết bị hỗ trợ giải mã H.264 4K; nếu chạy chậm, dùng lại bộ ba file intro.mp4, poster.jpg, final.jpg từ V3.1.
- Kiểm tra thông số, giải mã video và ZIP; chưa kiểm thử phát trên trình duyệt.

Các mục V3.1/V3 bên dưới là lịch sử phiên bản.

## Cập nhật V3.1

- Hàn Lập dùng video MP4 người dùng cung cấp, không còn dùng clip 2.5D. Dựng 8,5 giây từ 14,5–17,5 và 25,8–31,3 giây của video gốc. H.264, 1024×576, 30 FPS, không tiếng. Không tăng độ phân giải giả.
- `hanli/poster.jpg` là khung đầu và `hanli/final.jpg` là khung cuối; khung cuối được dùng cố định cho cinematic mặc định, kể cả khi bỏ qua intro hoặc video không tải được. Video riêng trong Studio vẫn dùng khung hình capture.
- Tên hiệu ứng đổi thành Kiếm trận khai mở để phù hợp hình ảnh giao phong trong video. Giảm cường độ hạt và kích thước tiêu đề để không che cảnh gốc.
- Vương Lâm, bốn truyện khác, Reader và Studio giữ nguyên chức năng. Script render 2.5D không ghi đè video Hàn Lập nữa.
- Kiểm tra quyền sử dụng clip trước khi phát hành công khai.

Các ghi chú V3 bên dưới mô tả nền tảng trước cập nhật.

Nâng cấp trực tiếp từ V2, giữ React, Three.js, giao diện thư viện và Reader. Không thêm npm dependencies. ZIP gốc không có ThreeUI; V3 không tự cài hoặc thay thế ThreeUI.

## 1. Chạy trên VS Code

Mở thư mục Nocturne, dùng Node.js 22.12+ tương thích Vite 8:

```powershell
npm ci
npm run dev
```

Mở URL hiện trong Terminal. Chọn Phàm Nhân Tu Tiên hoặc Tiên Nghịch → BƯỚC VÀO THẾ GIỚI NÀY. Hàn Lập 8,5 giây, Vương Lâm 8 giây, sau đó chuyển dần sang Reader (~0,85 giây). Có bỏ qua intro, xem lại, chuyển chương mẫu, quay về thư viện.

## 2. Cinematic V3

- Ở V3 ban đầu, hai clip mẫu được render lại từ ảnh tham khảo trong Word: depth mask gần đúng vẽ thủ công, dịch chuyển gần–xa, chuyển động camera, ánh sáng môi trường và vignette. Render nội bộ 1280×720 rồi xuất 1920×1080, H.264, 30 FPS, 8 giây. Không phải video nhân vật 3D thật, không có chuyển động cơ thể/tóc/trang phục độc lập.
- Three.js giữ lớp hạt và sương realtime; giảm hạt sáng trước vùng giữa, giảm cường độ hiệu ứng khi dùng clip riêng để tránh che nhân vật.
- Timeline bám theo thời gian video khi phát; giới hạn thời gian tổng khoảng 10 giây, kể cả khi video lỗi/chậm. Nếu chậm hoặc bị bỏ qua, giữ khung hình khả dụng cuối cùng, không cam kết đến đúng điểm cuối được chọn trong tình huống lỗi.
- Video tạm dừng và giữ hiển thị trong lúc ảnh Canvas được giải mã, hạn chế nháy nền lúc chuyển cảnh. Nếu Canvas không capture được thì giữ video đã dừng hoặc poster khi không có video.

## 3. Cinematic Studio (video riêng trên thiết bị)

1. Vào một truyện; chờ intro xong hoặc bấm Bỏ qua intro.
2. Trong khối Phân cảnh của bạn, bấm Chọn video. Chọn MP4 H.264 dài ít nhất 5 giây.
3. Xem trước video; chọn Điểm bắt đầu và Thời lượng từ 5–9 giây. Nút Xem khung hình cuối đưa trình xem trước gần cuối đoạn đã chọn.
4. Bấm Áp dụng & phát intro. Cinematic dùng đoạn đã chọn (không cắt/ghi đè file gốc), tắt tiếng, kết hợp 3D. Sau đó giữ frame cuối đã phát làm nền; chương đang đọc vẫn được giữ.
5. Dùng Xem lại intro để phát lại, hoặc Khôi phục cinematic mặc định để trở về clip mẫu.

Clip Studio dùng Blob URL, không tải lên máy chủ, không lưu sau khi thoát Reader/reload. Đây là công cụ thử nghiệm local, không phải upload admin hay thư viện video lưu vĩnh viễn.

## 4. Đưa video vào dự án vĩnh viễn

Dùng video có quyền sử dụng. Chuẩn bị clip 5–9 giây, MP4/H.264, tỷ lệ 16:9, tránh màn hình đen ở cuối. Thay:
- `public/cinematics/hanli/intro.mp4`
- `public/cinematics/wanglin/intro.mp4`

Chỉnh `duration` trong `src/data/cinematicConfig.js` tương ứng (5–9 giây), có thể thêm `clipStart` nếu muốn chọn điểm bắt đầu. Thay `poster.jpg` cùng thư mục bằng ảnh được phép sử dụng. Với Hàn Lập, thay cả `final.jpg` bằng khung cuối video mới (hoặc bỏ `finalPoster` trong cấu hình nếu muốn dùng Canvas). Ảnh tham khảo trong Word chỉ để thử nghiệm nội bộ, không xác nhận quyền phát hành công khai.

## 5. File chính

- `src/components/cinematic/ClipStudio.jsx`: chọn MP4, xem trước, chọn đoạn phát.
- `src/components/cinematic/CinematicPlayer.jsx`: phát/seek, timeline, giới hạn thời gian, giữ khung hình cuối, fade, replay.
- `src/components/cinematic/CinematicParticles.jsx`: Three.js realtime, hiệu ứng khác nhau theo truyện.
- `src/components/cinematic/cinematic.css`: layout, studio, overlay và chuyển cảnh.
- `src/pages/Reader.jsx`: kết nối Studio, giữ chương, giải phóng Blob URL.
- `src/data/cinematicConfig.js`: cấu hình mặc định.
- `tools/render_depth_previews.py`: script tùy chọn để dựng lại clip 2.5D (Python, OpenCV, NumPy, FFmpeg; không cần để chạy web).

## 6. Giới hạn và kiểm tra

- Hai MP4 được xác minh thông số bằng FFprobe và giải mã bằng FFmpeg; cú pháp JS/JSX kiểm tra qua TypeScript transpiler.
- Kiểm thử Chromium không thể chạy vì chính sách môi trường chặn điều hướng (ERR_BLOCKED_BY_ADMINISTRATOR). Chưa xác nhận hình ảnh WebGL, luồng chọn clip, capture hay build Vite thực tế. Native binding Linux không có trong ZIP gốc Windows. Cần chạy npm ci và npm run build/dev trên máy của bạn để xác nhận.
- Hai chương mẫu là văn bản tự viết thử UI, không phải nội dung nguyên tác. Bốn truyện còn lại vẫn dùng cinematic mặc định. Vương Lâm vẫn dùng clip 2.5D; chưa có rigged character hoặc animation tóc/vải tự dựng. 


## V3.3 — Han Li / Preserve Detail
- Giữ nguyên MP4 3840 × 2160, 30 FPS, 8.5 giây của V3.2, không mã hóa lại.
- Hàn Lập sử dụng object-fit: contain và bỏ scale/translate trên video và ảnh nền. Màn hình khác 16:9 có viền tối thay vì cắt hình.
- Giữ chuyển cảnh giảm sáng và particles 3D. Vương Lâm không đổi cách hiển thị.
- Chụp frame động Hàn Lập tối đa 3840px, JPEG 98%; ảnh cuối dựng sẵn vẫn được ưu tiên.
- Đây là tối ưu cách hiển thị, không phải AI super-resolution; nguồn gốc vẫn là 576p.
- Chưa kiểm thử trình duyệt/WebGL thực tế.
