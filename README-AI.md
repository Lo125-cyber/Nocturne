# Nocturne V3.4 — Hàn Lập 4K và quy trình AI tùy chọn

## Bản chạy ngay
- Giữ nguyên React, Reader, Three.js, video Vương Lâm và giao diện V3.3 (contain, không zoom dư thừa).
- Clip Hàn Lập giữ cùng 8,5 giây, dùng lại nguồn edit 1024×576 (255 frame), lọc nhiễu nhẹ, nội suy chuyển động FFmpeg ở độ phân giải gốc, upscale Lanczos và tăng nét nhẹ. Hai đoạn được nội suy riêng để tránh tạo khung hình xuyên qua điểm cắt 3 giây. Không phải AI, không phải 4K gốc. 60 FPS nội suy có thể tạo lỗi ở các đoạn năng lượng chuyển động nhanh.
- Chạy `npm ci` và `npm run dev` trong VS Code.

## Chạy AI thật trên Windows (tùy chọn)
Môi trường tạo ZIP không có GPU hoặc quyền tải trọng số nên chưa chạy Real-ESRGAN. Script dưới đây đã kiểm tra cú pháp, chưa kiểm thử với GPU/NCNN thật.

1. Cài Python 3 và FFmpeg (có `ffmpeg` và `ffprobe` trong PATH). Kiểm tra trong terminal: `python --version`, `ffmpeg -version`, `ffprobe -version`.
2. Tải bản portable Windows chính thức: https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesrgan-ncnn-vulkan-20220424-windows.zip . Giải nén nguyên thư mục (gồm file exe và `models`), ví dụ `C:\AI\RealESRGAN`. Cần GPU/driver hỗ trợ Vulkan, và đủ dung lượng tạm cho 510 PNG 4K (khuyến nghị vài GB trống trở lên).
3. Mở terminal tại thư mục Nocturne, chạy (sửa đường dẫn exe theo máy):

```powershell
python tools/enhance_hanli_ai.py --ncnn "C:\AI\RealESRGAN\realesrgan-ncnn-vulkan.exe" --fps 60
```

Script sử dụng bản cắt nguồn 576p kèm theo, KHÔNG sử dụng video đã upscale. Mô hình `realesr-animevideov3` x4 xuất 4096×2304, sau đó resize về 3840×2160. Nội suy 60 FPS bằng FFmpeg, không phải AI interpolation. Mô hình xử lý từng ảnh và có thể tạo chi tiết sai hoặc nhấp nháy; không bảo đảm giống 4K gốc. Nếu GPU thiếu bộ nhớ, thêm `--tile 64`. Nếu muốn tránh lỗi nội suy hoặc giảm tải, dùng `--fps 30`.

4. Khi thành công, script thay 3 file trong `public/cinematics/hanli/`: `intro.mp4`, `poster.jpg`, `final.jpg`. Bản cũ sao lưu trong `tools/hanli-backup/`. Khởi động lại Vite, làm mới trang. Để phục hồi, chép 3 file từ backup trở lại đúng thư mục public.

Tài liệu chính thức: https://github.com/xinntao/Real-ESRGAN/blob/master/docs/anime_video_model.md

Không cần Python/NCNN để chỉ chạy website. Cần có quyền sử dụng video khi phát hành công khai.
