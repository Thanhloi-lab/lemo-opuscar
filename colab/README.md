# Google Colab Hybrid Offload Guide

Chế độ **Hybrid Local + Google Colab** giúp bạn giảm tải phần nặng nhất (TTS/Whisper trên GPU và render/mux `.mp4`) sang Google Colab, trong khi toàn bộ việc viết kịch bản, dựng code scene và xem thử vài frame still vẫn thực hiện nhẹ nhàng ở máy local.

---

## Chế độ Tự động qua Colab CLI (`google-colab-cli` + `studio/colab_run.py`) — Khuyên dùng

Không cần mở trình duyệt, không cần Google Drive, không cần MCP server: toàn bộ quy trình chạy trực tiếp từ terminal qua CLI chính chủ `google-colab-cli`.

### Cài đặt & đăng nhập 1 lần duy nhất
```sh
uv tool install google-colab-cli
colab sessions
```
*(Lệnh `colab sessions` lần đầu sẽ mở trình duyệt đăng nhập tài khoản Google và lưu token vào keyring hệ thống. Nếu muốn chạy không cần trình duyệt qua gcloud ADC, dùng `gcloud auth application-default login --scopes=openid,https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/userinfo.email,https://www.googleapis.com/auth/colaboratory` rồi truyền thêm `--auth adc`.)*

### Chạy offload chỉ bằng 1 lệnh
- **Render + Mix + Mux (tự đóng gói → đẩy lên VM Colab GPU → render → tải kết quả → tắt VM → giải nén):**
  ```sh
  .venv/bin/python studio/colab_run.py <thu-muc-phim> --stage render --gpu T4
  ```
- **Nếu đã đóng gói sẵn file `.zip` (ví dụ `erasto-mexico-cave-colab-render.zip`):**
  ```sh
  .venv/bin/python studio/colab_run.py <thu-muc-phim> --bundle <duong-dan/file.zip> --stage render --gpu T4
  ```
- **Chỉ chạy Voice & ASR trên GPU Colab:**
  ```sh
  .venv/bin/python studio/colab_run.py <thu-muc-phim> --stage voice --gpu T4
  ```
- **Chạy cả Voice/ASR và Render/Mux:**
  ```sh
  .venv/bin/python studio/colab_run.py <thu-muc-phim> --stage all --gpu T4
  ```

*(Trên Windows PowerShell, thay `.venv/bin/python` bằng `.\.venv\Scripts\python.exe`. `colab_run.py` luôn tự gọi `colab stop` trong `finally:` để không bị tốn Compute Units khi xong việc hoặc lỗi. Dùng `--gpu L4` / `A100` nếu có Colab Pro, hoặc `--gpu none` để chạy CPU.)*

---

## Quy trình 3 bước qua trình duyệt (Dự phòng — dùng `render_on_colab.ipynb`)

### Bước 1 — Đóng gói job từ máy local

- **Chỉ offload Voice & ASR** (khi muốn mượn GPU Colab chạy TTS + Whisper rồi render ở local):
  ```sh
  .venv/bin/python studio/colab_pack.py pack <thu-muc-phim> --stage voice
  ```
- **Chỉ offload Render Video + Mix + Mux** (khuyên dùng khi bạn đã có voice hoặc vừa sửa animation):
  ```sh
  .venv/bin/python studio/colab_pack.py pack <thu-muc-phim> --stage render
  ```
- **Offload cả Voice/ASR lẫn Render + Mux**:
  ```sh
  .venv/bin/python studio/colab_pack.py pack <thu-muc-phim> --stage all
  ```

*(Trên Windows PowerShell, thay `.venv/bin/python` bằng `.\.venv\Scripts\python.exe`.)*

File gói sẽ được tạo tại `<thu-muc-phim>/out/<slug>-colab-<stage>.zip`. Hãy copy file này lên Google Drive thư mục `MyDrive/lemo-opuscar-jobs/` (hoặc upload trực tiếp ở bước 2).

### Bước 2 — Chạy trên Google Colab

1. Mở [render_on_colab.ipynb](render_on_colab.ipynb) trên Google Colab.
2. Chọn **Runtime → Change runtime type → T4 GPU** (hoặc L4/A100 nếu có Colab Pro).
3. Chỉnh `SOURCE_MODE`:
   - `google_drive` *(mặc định)*: tự mount Drive và lấy file `.zip` mới nhất trong `MyDrive/lemo-opuscar-jobs/`.
   - `upload_zip`: chọn file `.zip` upload thẳng từ máy tính.
4. Bấm **Runtime → Run all**.

Notebook sẽ tự động:
- Cài Node.js 22, FFmpeg 7+ (hỗ trợ `h264_nvenc`), Chromium deps và các gói của `lemo-opuscar`.
- Probe tự động WebGL GPU (`LEMO_ANGLE=egl`, tự fallback về `swiftshader` nếu runtime không cấp GPU EGL) và encoder (`h264_nvenc` nếu có, fallback `libx264`).
- Bật `LEMO_NO_SANDBOX=1` cho Chromium chạy dưới quyền `root` của Colab.
- Lưu kết quả `<slug>-colab-out-<stage>.zip` (kèm file `.mp4`, `poster.jpg`, `subtitles_*.srt`) vào `MyDrive/lemo-opuscar-jobs/outputs/<slug>/`.

### Bước 3 — Giải nén kết quả về máy local

Tải `<slug>-colab-out-<stage>.zip` về máy (hoặc trỏ thẳng vào thư mục Google Drive Desktop) rồi chạy:

```sh
.venv/bin/python studio/colab_pack.py unpack <duong-dan/out.zip> --into <thu-muc-phim>
```

Sau đó tiếp tục bước QA (`readcheck.mjs`, `opuscar-video-qa`) hoặc bàn giao như bình thường.

---

## Lưu ý về Colab Free vs Pro

- **Colab Free (2 vCPU, T4 GPU):** Đặt `WORKERS = 2` (mặc định trong notebook). Voice/Whisper và render 2D chạy ổn định; render 3D/WebGL phụ thuộc vào việc container có hỗ trợ EGL (`egl` nhanh, `swiftshader` chậm hơn vì render 3D bằng CPU).
- **Colab Pro (nhiều vCPU hơn, L4/A100 GPU):** Có thể tăng `WORKERS = 3` hoặc `4`.
- **Chạy local trở lại bất cứ lúc nào:** Mọi cờ Colab (`LEMO_NO_SANDBOX`, `LEMO_ANGLE=egl`, `LEMO_ENCODER=h264_nvenc`) chỉ kích hoạt khi được truyền qua biến môi trường (hoặc trên Linux root), hoàn toàn không thay đổi hành vi mặc định trên Windows/macOS local.
