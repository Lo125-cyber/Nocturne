# Nocturne V3.7 – AI Video Studio (local)

V3.7 dùng chính `ai_backend/models/Nocturne-VideoSR.pth` từ Colab (checkpoint 1250, PSNR validation báo cáo 40.168106 dB). Không cần train lại. Video Hàn Lập 4K của V3.6 và các truyện hiện có được giữ nguyên. Không có API AI bên ngoài.

## 1. Chuẩn bị Windows

- Python 3.11 hoặc 3.12 (64-bit), Node.js phù hợp Vite của dự án.
- Cài FFmpeg có `libx264` và FFprobe, thêm thư mục `bin` vào PATH; mở lại VS Code. Kiểm tra `ffmpeg -version`, `ffprobe -version`.
- GPU NVIDIA hỗ trợ CUDA được khuyến nghị. Cập nhật driver; kiểm tra `nvidia-smi`. CPU vẫn được hỗ trợ nhưng có thể rất chậm. GPU Colab không được sử dụng bởi backend local.

## 2. Terminal 1 — Python backend

Mở đúng thư mục Nocturne (có package.json và ai_backend), chạy PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
```

Nếu có NVIDIA: mở https://pytorch.org/get-started/locally/ và chọn Windows/Pip/Python/CUDA phù hợp driver. Dùng lệnh từ trang, thay `pip` hoặc `pip3` bằng `.\.venv\Scripts\python.exe -m pip` để cài vào môi trường này. Nếu chỉ CPU, dùng:

```powershell
.\.venv\Scripts\python.exe -m pip install torch --index-url https://download.pytorch.org/whl/cpu
```

Sau đó:

```powershell
.\.venv\Scripts\python.exe -m pip install -r ai_backend/requirements.txt
.\.venv\Scripts\python.exe -c "import torch; print('CUDA:',torch.cuda.is_available()); print(torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CPU')"
.\.venv\Scripts\python.exe -m uvicorn ai_backend.main:app --host 127.0.0.1 --port 8765
```

Giữ Terminal mở. Truy cập http://127.0.0.1:8765/api/ai/health để kiểm tra `ready: true` và `device`. `ready` chỉ kiểm tra file trọng số/FFmpeg có mặt; lần xử lý đầu tiên mới nạp trọng số. Nếu dùng Python khác, thay `py -3.12` bằng phiên bản đã cài phù hợp.

## 3. Terminal 2 — React

```powershell
npm ci
npm run dev
```

Mở địa chỉ localhost do Vite in ra. Không dùng `--host 0.0.0.0` hay expose backend ra Internet. Vite chuyển tiếp `/api/ai` tới backend local. Không cần đổi CORS hay tạo tunnel.

## 4. Sử dụng AI

1. Chọn truyện → Bước vào thế giới này → chờ intro hoặc bỏ qua.
2. Mở Phân cảnh của bạn → Chọn video (MP4 H.264 khuyến nghị; MOV/MKV/WebM tùy trình duyệt hỗ trợ xem trước).
3. Chọn điểm bắt đầu và thời lượng 5–9 giây, chọn 4K UHD, FPS nguồn.
4. Nhấn **Phục hồi video bằng AI**. Upload tối đa 300 MiB; xử lý một tác vụ tại một thời điểm. Tiến độ dựa trên frame thực tế. Có nút hủy.
5. Xem video AI, nhấn **Áp dụng & phát intro**. Cinematic dùng video mới, ảnh đầu/ảnh cuối do backend tạo; lựa chọn được lưu riêng theo ID truyện trong localStorage. Có thể tải video MP4 hoặc khôi phục cinematic mặc định. Nếu backend tắt, Reader trở về cinematic mặc định khi mở lại truyện.

Backend lưu mỗi tác vụ tại `ai_backend/jobs/<uuid>/`: `intro.mp4`, `poster.jpg`, `final.jpg`, `report.json`, `state.json`. Video upload gốc được xóa sau xử lý; kết quả được lưu tới khi bạn xóa thư mục tác vụ. Khi không còn tác vụ chạy, bạn có thể dọn thư mục jobs cũ để tiết kiệm dung lượng. Đóng/mở lại Studio vẫn theo dõi được tác vụ đang xử lý trong cùng phiên trình duyệt. Khi máy chủ dừng trong lúc xử lý, tác vụ bị gián đoạn; cần chạy lại.

## 5. Phương pháp và giới hạn

- RRDBNet ×4, đúng kiến trúc và trọng số fine-tuned từ notebook; inference từng frame, tile 128 trên CUDA/64 trên CPU, fallback tile nhỏ nếu CUDA thiếu bộ nhớ.
- Chỉ đoạn đã chọn được xử lý, không phải cả video dài; giữ tỉ lệ gốc. Video 16:9 đạt 3840×2160 ở 4K; video dọc 9:16 đạt 2160×3840. Tỉ lệ khác vừa trong khung đích. Đầu vào lớn hơn Full HD được thu nhỏ trước inference để giới hạn RAM/VRAM. Nguồn quá nhỏ sẽ vẫn cần resize sau x4. Không phải 4K nguyên bản.
- Giữ FPS nguồn (tối đa 60) hoặc giảm xuống tối đa 30; chuẩn hóa video VFR sang CFR. Không tạo chuyển động 60 FPS bằng RIFE. Không có tùy chọn giả lập denoise hoặc sharpening tách riêng; khả năng phục hồi là của mạng đã huấn luyện.
- H.264 CRF 17, yuv420p, faststart; tắt âm thanh như cinematic cũ. Giữ khung hình cuối được trích từ video đã encode. Không yêu cầu model chạy mỗi lần người đọc mở truyện.
- Local-only single worker, không có đăng nhập/queue nhiều người dùng. Không triển khai public qua Vercel. Muốn triển khai online cần backend GPU, xác thực, quota và storage riêng.
- Kiểm thử trong môi trường chuẩn bị: load đúng trọng số, thử upload và inference thực bằng CPU với video tổng hợp nhỏ, API status, video output, poster/final, HTTP Range; không kiểm thử GPU hoặc chạy giao diện trình duyệt trên Windows.
