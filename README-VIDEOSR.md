# Nocturne V3.5 — Colab VideoSR

Bản này giữ video FFmpeg V3.4 hiện có cho đến khi bạn cài kết quả AI thực tế. Không có trọng số tự train sẵn.

1. Mở `ai/Nocturne_VideoSR_Colab.ipynb` bằng Google Colab; chọn GPU, chạy từng cell và xác nhận quyền mount Drive. Clip nguồn `tools/source/hanli-576p.mp4` có thể đặt tại MyDrive/hanli-576p.mp4 hoặc upload khi notebook yêu cầu.
2. Nếu có dataset 3D HD thật, thêm ít nhất hai video khác nhau có quyền sử dụng vào MyDrive/Nocturne-VideoSR/hr_videos. Nếu không, notebook mặc định tải Sintel (~1.1 GB) để thử nghiệm. Không dùng bản upscale 4K của Hàn Lập làm HR.
3. Huấn luyện mặc định 1500 bước, checkpoint mỗi 250 bước. Nếu bị ngắt, giữ nguyên cấu hình và chạy lại từ đầu; notebook sẽ đọc checkpoint. Có thể tăng STEPS lên 5000 khi có dữ liệu phù hợp. Dataset cache trên runtime; checkpoint nằm trên Drive.
4. So sánh Lanczos / pretrained / fine-tuned và kiểm tra các chi tiết, nhấp nháy. Notebook mặc định chọn theo PSNR validation; có thể chọn thủ công. Chỉ fine-tune generator RRDBNet (L1 + gradient), không phải full GAN, không có temporal consistency model. Chất lượng không đảm bảo hơn pretrained, và không phải 4K native.
5. Tải MyDrive/Nocturne-VideoSR/output/hanli-ai-assets.zip. Cài Python và FFmpeg trên Windows (ffprobe phải có trong PATH). Trong terminal VS Code tại thư mục Nocturne:

```powershell
python tools/install_ai_assets.py "C:\Users\Lenovo\Downloads\hanli-ai-assets.zip"
npm ci
npm run dev
```

Script kiểm tra 4K H.264, 30 FPS, 255 frame, 8.5s; sao lưu tài nguyên cũ vào tools/backups. Không thay đổi code React, Three.js, hay Vương Lâm. Video giữ 30 FPS gốc để tránh lỗi nội suy; 60 FPS có thể làm sau khi chất lượng đạt yêu cầu.

Tham khảo: https://github.com/k4yt3x/video2x ; https://github.com/xinntao/Real-ESRGAN ; https://durian.blender.org/download/ (Sintel © Blender Foundation, CC BY 3.0).
