# Project Manager — Quản lý dự án trên ERPNext

Hệ thống quản lý dự án tái sử dụng được cho nhiều ngành, thí điểm cho **thi công xây dựng**. Chạy trên
Frappe/ERPNext v16 bằng Docker. Kế hoạch đầy đủ: [docs/KE_HOACH.md](docs/KE_HOACH.md).

| App | Vai trò |
|---|---|
| `project_manager` | Lõi dùng chung mọi ngành: dự án, công việc, tiến độ, giao việc, cảnh báo, biểu mẫu, phân quyền, SPA `/pm` |
| `pm_construction` | Lớp nghiệp vụ thi công: hạng mục, khối lượng, nhật ký thi công, vật tư, máy, nghiệm thu. Phụ thuộc lõi; lõi không bao giờ import lớp này |
| `pm_archive` | Lưu trữ hồ sơ dự án: danh mục hồ sơ, lập hồ sơ, nộp lưu (khóa, SHA-256), kiểm toàn vẹn, mục lục, bản giấy, gói nộp lưu TT 05/2025. Cũng là một lớp: phụ thuộc lõi, không import lớp thi công |

Trạng thái: **M0–M13 xong**. Đã có:
- dự án, WBS, giao việc, tiến độ cộng dồn; Gantt, đường găng, baseline;
- biểu mẫu; trao đổi, tài liệu, chạy khi mất mạng;
- lớp thi công: BOQ, nhật ký, nghiệm thu, vật tư, máy, chấm công, chi phí;
- cảnh báo, chuyển giai đoạn; khối lượng công việc, hiệu suất;
- báo cáo, ngân sách và EVM, rủi ro, phát sinh, MS Project, hồ sơ dự án;
- triển khai prod, sao lưu và khôi phục;
- lưu trữ hồ sơ dự án (M12);
- giao diện cho doanh nghiệp, tổ chức (M13): logo, màu và tên của từng công ty, trang làm việc theo vai trò, hộp "Chờ tôi duyệt", tab dự án theo nhóm, giao diện sáng và tối, đạt WCAG 2.1 AA.

| Trang chủ của quản lý dự án | Rủi ro của một dự án, giao diện tối |
|---|---|
| ![Trang Tổng quan: việc quá hạn, chờ duyệt, cảnh báo, dự án của tôi](docs/images/trang-chu.webp) | ![Tab Rủi ro, vấn đề ở giao diện tối, tab dự án theo nhóm](docs/images/rui-ro-giao-dien-toi.webp) |
| **Tổng quan dự án** | **Gantt: đã làm theo màu công ty, kế hoạch xám, đường găng đỏ** |
| ![Tổng quan nhà xưởng: sức khỏe, giai đoạn, cảnh báo, tiến độ](docs/images/du-an-tong-quan.webp) | ![Gantt của nhà phố với đường găng và dự báo trễ](docs/images/gantt.webp) |

Trên điện thoại (390 px, cài như ứng dụng, chạy khi mất mạng):

<img src="docs/images/dien-thoai-trang-chu.webp" alt="Trang chủ trên điện thoại" width="260"> <img src="docs/images/dien-thoai-may.webp" alt="Tab Máy trên điện thoại" width="260">

Tiến độ từng phase: [docs/build-log/00-tong-quan-tien-do.md](docs/build-log/00-tong-quan-tien-do.md).

Tài liệu:
- [Hướng dẫn sử dụng](docs/HUONG_DAN_SU_DUNG.md)
- [Hướng dẫn thí điểm và kịch bản demo](docs/HUONG_DAN_THI_DIEM.md)
- [Danh sách tính năng](docs/DANH_SACH_CHUC_NANG.md) và [kịch bản demo toàn bộ chức năng](docs/KICH_BAN_DEMO.md)
- [Triển khai lên máy chủ](docs/DEPLOYMENT.md)
- [Sao lưu và khôi phục](docs/SAO_LUU_KHOI_PHUC.md)
- [Hiệu năng đo được](docs/HIEU_NANG.md)

## Chạy thử trên máy

Phần này để thử trên máy cá nhân. Cài cho doanh nghiệp trên máy chủ có tên miền và HTTPS thì xem [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) (`scripts/deploy_prod.sh`).

Yêu cầu: Docker Desktop (Windows/macOS) hoặc Docker Engine 24+ với Compose v2 (Linux); Docker được cấp **≥ 8 GB RAM**; khoảng 15 GB đĩa trống. Không cần cài Python, Node hay Frappe trên máy.

```bash
git clone https://github.com/darkside136317/project-manager-project.git
cd project-manager-project
```

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\bootstrap.ps1
```

Linux, macOS, Git Bash:

```bash
scripts/bootstrap.sh
```

Script bootstrap:
1. kiểm tra Docker;
2. tạo `docker/.env` từ `docker/.env.example` và **tự sinh mật khẩu** cho các biến trống;
3. build image `pm-custom` và MinIO (lần đầu mất vài phút; MinIO được build từ mã nguồn nên cần mạng để tải Go module);
4. tạo bucket MinIO cho ảnh và tài liệu (với tài khoản riêng của ứng dụng); tạo site, cài ERPNext và ba app (`project_manager`, `pm_construction`, `pm_archive`), chạy setup wizard ERPNext (công ty, năm tài chính, lịch nghỉ có ngày lễ Việt Nam) theo `docker/.env`;
5. khởi động toàn bộ dịch vụ và chờ site phản hồi.

Sau đó mở:
- `http://localhost:8890/pm` — giao diện quản lý dự án;
- `http://localhost:8890/desk` — ERPNext Desk.

Tài khoản `Administrator`, mật khẩu là `ADMIN_PASSWORD` trong `docker/.env`.

Chạy lại script bất cứ lúc nào: dữ liệu và mật khẩu được giữ nguyên, app nào site còn thiếu thì được cài thêm, site được migrate. Muốn đổi tên công ty, viết tắt, năm tài chính… thì sửa `docker/.env` **trước** lần bootstrap đầu tiên.

**Dữ liệu mẫu:** `cd docker && docker compose exec backend bench --site pm.localhost execute project_manager.project_manager.setup.demo.up` (nhà phố: kế hoạch, giao việc, biểu mẫu, baseline, trao đổi), rồi `... execute pm_construction.pm_construction.setup.demo.up` (nhà xưởng: BOQ, nhật ký thi công, nghiệm thu, cảnh báo đã leo thang, giai đoạn móng chờ biên bản cuối, kho công trường và vật tư theo định mức, máy, chấm công, chi phí). Sau cùng `... execute pm_archive.pm_archive.setup.demo.up` (hồ sơ lưu trữ của hai dự án, một dự án đã bàn giao có hồ sơ chờ và đã nộp lưu, người lưu trữ `demo.luutru@pm.localhost`, kho A). Gỡ theo thứ tự ngược lại (`demo.down` của lưu trữ trước). Kịch bản demo và cách đưa công trình thật vào: [docs/HUONG_DAN_THI_DIEM.md](docs/HUONG_DAN_THI_DIEM.md).

**Cài lên điện thoại:** mở `/pm` bằng Chrome (Android) hoặc Safari (iPhone), chọn "Thêm vào màn hình chính". Khi mất mạng, ứng dụng vẫn mở được; trao đổi, ảnh và báo cáo tiến độ viết lúc đó nằm ở màn **Hàng đợi gửi** và tự gửi khi có mạng (iPhone: khi mở lại ứng dụng). Ngoài `localhost`, trình duyệt chỉ cho chạy offline khi trang được phục vụ qua HTTPS.

Chạy cùng máy với `document_manager` được: hệ thống này dùng port `8890`, compose project `pmdev`, tiền tố volume `pm`, site `pm.localhost` (đều đổi được trong `docker/.env`).

### Dừng, xem log, xóa

```bash
cd docker
docker compose stop                 # dừng
docker compose logs -f backend      # xem log
docker compose down -v              # XÓA HẲN dữ liệu (volume) — không khôi phục được
```

Sao lưu trước khi xóa: `scripts/backup.sh`; khôi phục: `scripts/restore.sh <thư mục>` ([docs/SAO_LUU_KHOI_PHUC.md](docs/SAO_LUU_KHOI_PHUC.md)).

## Phát triển

```bash
scripts/bootstrap.sh --dev          # hoặc: scripts\bootstrap.ps1 -Dev
```

Chế độ dev mount mã nguồn vào container: Python tự nạp lại, thay đổi DocType/hook tự `bench migrate`, SPA tự build lại. Quay về chạy image: `--local` / `-Local`. Chi tiết: [docs/DEV_WORKFLOW.md](docs/DEV_WORKFLOW.md).

## Kiểm thử

```bash
cd docker
docker compose exec backend bench --site pm.localhost set-config allow_tests true
docker compose exec backend bench --site pm.localhost run-tests --app project_manager
docker compose exec backend bench --site pm.localhost run-tests --app pm_construction
docker compose exec backend bench --site pm.localhost run-tests --app pm_archive
cd .. && python scripts/e2e/smoke_http.py
```

SPA: `npm ci && npm test` trong `apps/project_manager/frontend`. Kịch bản trình duyệt (Playwright, cần Edge hoặc Chrome): `cd scripts/e2e/ui && npm ci && node pilot_flow.mjs` (và `site_flow`, `people_flow`, `control_flow`, `forms_flow`, `schedule_flow`, `discussion_flow`, `construction_flow`, `archive_flow`); xem [docs/DEV_WORKFLOW.md](docs/DEV_WORKFLOW.md).

CI (`.github/workflows/ci.yml`) chạy:
- kiểm tra tĩnh, test SPA;
- test lõi khi **không** cài lớp thi công;
- một bản clone sạch bootstrap từ đầu, chạy test của cả ba app;
- rồi đăng image lên GHCR.

## Cấu trúc thư mục

```
apps/project_manager/      lõi (Frappe app) + frontend/ (Vue 3 + Vite → public/spa)
apps/pm_construction/      lớp thi công (Frappe app)
apps/pm_archive/           lưu trữ hồ sơ dự án (Frappe app, cũng là một lớp)
docker/                    Dockerfile, compose (base, local, dev, prod, prod.bind), .env.example, .env.prod.example, mariadb/, minio/, dev/
scripts/                   bootstrap.ps1, bootstrap.sh, deploy_prod.sh, prod_compose.py, validate_prod_env.py,
                           backup.sh, restore.sh, e2e/ (smoke, kịch bản trình duyệt), perf/ (đo hiệu năng, load test), ci/
docs/                      kế hoạch, nhật ký xây dựng, truy vết yêu cầu, quy trình dev
```

## Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| `Docker chưa chạy` | Mở Docker Desktop, đợi biểu tượng chuyển xanh rồi chạy lại |
| Port 8890 đã bị dùng | Đổi `HTTP_PUBLISH_PORT` và `PUBLIC_URL` trong `docker/.env`, chạy lại bootstrap |
| Không tải ảnh, tài liệu lên được (báo MinIO) | `cd docker && docker compose up -d minio && docker compose run --rm minio-init`; màn **Giám sát hệ thống** cho biết MinIO đã bình thường chưa |
| Site trả 502 sau khi máy ngủ dậy | `cd docker && docker compose up -d` rồi `docker compose restart frontend` |
| Script `.sh` báo `\r: command not found` | Repo bị clone với CRLF: `git config core.autocrlf false`, xóa thư mục rồi clone lại (`.gitattributes` đã ép LF) |
| PowerShell chặn script | Chạy đúng lệnh có `-ExecutionPolicy Bypass` ở trên |
