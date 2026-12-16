# Nocturne V3.6 — Hàn Lập AI Restoration

Bản này tích hợp trực tiếp tài nguyên xuất từ phiên Google Colab của người dùng, dùng mô hình fine-tuned Nocturne-VideoSR. Không thay đổi code React, Three.js, cinematic Vương Lâm hoặc chức năng đọc truyện.

- Model: RealESRGAN_x4plus_anime_6B, fine-tuned 1500 steps; best reported PSNR 40.168106 dB (step 1250).
- Video: 3840 × 2160, H.264 High, yuv420p, 30 FPS, 255 frames, 8.5s.
- Dung lượng intro: 77,606,192 bytes (~74 MiB). Giữ nguyên file do Colab xuất, không nén lại.
- Ba tài nguyên và report.json: public/cinematics/hanli/.
- Trọng số .pth vẫn được lưu trên Drive; không cần tải trọng số để chạy web.

## Chạy trên VS Code

```bash
npm ci
npm run dev
```

Chọn Phàm Nhân Tu Tiên → BƯỚC VÀO THẾ GIỚI NÀY. Nếu trình duyệt còn dùng cache cũ, Ctrl+F5.

## Kiểm tra

Đã kiểm tra ffprobe, giải mã toàn bộ video, kích thước poster/final, và script cài asset. Chưa kiểm thử thực tế WebGL/trình duyệt. Video dùng SR từng frame, không phải nguồn 4K native và chưa có mô hình temporal; cần kiểm tra flicker bằng mắt. Bitrate trung bình khoảng 73 Mbps nên tải lần đầu trên mạng chậm có thể mất thời gian.

Bản V3.5 gốc vẫn là bản sao lưu. Không đóng gói backup cũ để tránh tăng dung lượng. Có thể dùng tools/install_ai_assets.py với file zip Colab khác (cần FFmpeg/ffprobe trong PATH).
