# Quy trình phát triển

## Chế độ dev

```bash
scripts/bootstrap.sh --dev        # Windows: scripts\bootstrap.ps1 -Dev
```

`--dev` đặt `COMPOSE_FILE=docker-compose.yml,docker-compose.dev.yml` trong `docker/.env`. Từ đó mọi lệnh `docker compose` chạy trong `docker/` đều dùng overlay dev:

| Dịch vụ | Việc làm |
|---|---|
| backend | gunicorn `--reload` (theo dõi bằng polling) |
| queue-pm, queue-short, queue-long, scheduler | chạy qua `dev/autoreload.py`: khởi động lại khi có file `.py` đổi |
| dev-watcher | đổi DocType JSON / fixtures / `patches.txt` / `hooks.py` / `install.py` → `bench migrate`; đổi `.html/.js/.css/.md` → xóa cache website |
| spa-watch | `npm run watch` trong `apps/project_manager/frontend` → build lại vào `project_manager/public/spa` |
| meilisearch | mở thêm `127.0.0.1:7701` để gỡ lỗi |

Polling được dùng vì bind mount từ Windows không phát sự kiện file.

Quay lại chạy image: `scripts/bootstrap.sh --local`. Sau khi đổi mã nguồn ở chế độ local, phải build lại image (`scripts/bootstrap.sh`).

## Lệnh thường dùng (trong `docker/`)

```bash
docker compose exec backend bench --site pm.localhost migrate
docker compose exec backend bench --site pm.localhost console
docker compose exec backend bench --site pm.localhost run-tests --app project_manager --module project_manager.tests.test_bootstrap
docker compose logs -f backend queue-pm
docker compose exec backend bench --site pm.localhost execute project_manager.project_manager.setup.demo.up    # dữ liệu mẫu
docker compose exec backend bench --site pm.localhost execute project_manager.project_manager.setup.demo.down  # gỡ dữ liệu mẫu
```

Đo rollup (dự án tạm 2.000 việc, tự xóa; worker `queue-pm` phải đang chạy):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - < ../scripts/perf/rollup_check.py
```

Kịch bản trình duyệt (cần Edge hoặc Chrome đã cài; tạo một dự án và một mẫu mã `E2E-...`, nên chỉ chạy trên site thử hoặc site dev; ảnh chụp từng bước nằm ở `scripts/e2e/ui/out/`):

```bash
cd scripts/e2e/ui && npm ci && node forms_flow.mjs
```

Kịch bản lịch trình (chạy từ gốc repo; tạo dự án "Dự án thử lịch trình ..."):

```bash
cd scripts/e2e/ui && node schedule_flow.mjs
```

Đo Gantt 2.000 việc, ba bước. Tạo dự án tạm (trong `docker/`), lệnh in ra `PROJECT=PROJ-xxxx`:

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -e PERF_TASKS=2000 -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/gantt_seed.py
```

Đo trên trình duyệt (từ gốc repo):

```bash
cd scripts/e2e/ui && node gantt_perf.mjs PROJ-xxxx
```

Dọn dự án tạm (trong `docker/`):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - reset < ../scripts/perf/gantt_seed.py
```

Kịch bản trao đổi, ảnh, tài liệu, offline (chạy từ gốc repo; tạo dự án "Dự án thử trao đổi ..."):

```bash
cd scripts/e2e/ui && node discussion_flow.mjs
```

Đo dòng thời gian 50.000 mục, rồi dọn (trong `docker/`):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/timeline_check.py
```

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - reset < ../scripts/perf/timeline_check.py
```

Kịch bản lớp thi công (chạy từ gốc repo; tạo dự án "Dự án thử thi công ..."):

```bash
cd scripts/e2e/ui && node construction_flow.mjs
```

Dữ liệu mẫu của lớp thi công (trong `docker/`; dựng sau, gỡ trước dữ liệu mẫu của lõi):

```bash
docker compose exec backend bench --site pm.localhost execute pm_construction.pm_construction.setup.demo.up
```

```bash
docker compose exec backend bench --site pm.localhost execute pm_construction.pm_construction.setup.demo.down
```

Kịch bản thí điểm M7 trên dữ liệu mẫu nhà xưởng (chạy từ gốc repo). Kịch bản duyệt biên bản nghiệm thu cuối nên làm đổi dữ liệu mẫu: muốn chạy lại thì gỡ rồi dựng lại dữ liệu mẫu thi công như trên.

```bash
cd scripts/e2e/ui && node pilot_flow.mjs
```

Kịch bản vật tư, máy, chấm công M8 trên dữ liệu mẫu nhà xưởng (chạy từ gốc repo; đổi dữ liệu mẫu, muốn chạy lại thì dựng lại dữ liệu mẫu thi công):

```bash
cd scripts/e2e/ui && node site_flow.mjs
```

Kịch bản khối lượng công việc, hiệu suất, danh mục v2 của M9 trên hai dữ liệu mẫu (nhà phố và nhà xưởng; chạy từ gốc repo; kỳ nghỉ nó ghi được xóa khi xong):

```bash
cd scripts/e2e/ui && node people_flow.mjs
```

Kịch bản kiểm soát dự án M10 trên dữ liệu mẫu nhà phố (ngân sách, rủi ro, phát sinh, báo cáo, MS Project, hồ sơ dự án; chạy từ gốc repo; đổi dữ liệu mẫu và để lại một dự án tạm đã đóng "E2E MS Project …"):

```bash
cd scripts/e2e/ui && node control_flow.mjs
```

Kịch bản giao diện M13 (chạy từ gốc repo; mỗi kịch bản trả lại cài đặt như cũ khi xong):

```bash
cd scripts/e2e/ui && node ui_tour.mjs      # mọi màn hình chính: sáng/tối, máy tính/điện thoại, không cuộn ngang
cd scripts/e2e/ui && node brand_flow.mjs   # U2: thương hiệu công ty, manifest, trang đăng nhập, đầu trang in
cd scripts/e2e/ui && node shell_flow.mjs   # U3: breadcrumb, nhóm tab, dự án ghim, gần đây, Ctrl K, thanh bên thu gọn
cd scripts/e2e/ui && node home_flow.mjs    # U5: trang chủ, Chờ tôi duyệt (để lại một phát sinh đã duyệt ở nhà phố mẫu)
cd scripts/e2e/ui && node audit.mjs        # U7: axe (WCAG 2.1 A, AA) trên mọi màn hình chính, sáng/tối, máy tính/điện thoại, phóng to 200 %; chỉ đọc
```

Đo báo cáo, EVM, MS Project 2.000 việc, hồ sơ dự án trên 50 dự án tạm (trong `docker/`; tự dọn khi xong):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -e PERF_PROJECTS=50 -e PERF_TASKS=200 -e PERF_BIG=2000 -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/control_check.py
```

Đo khối lượng công việc, hiệu suất, danh mục v2 trên 50 dự án tạm, 120 người (trong `docker/`; tự dọn khi xong, `reset` để dọn nếu bị ngắt):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -e PERF_PROJECTS=50 -e PERF_TASKS=200 -e PERF_PEOPLE=120 -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/people_check.py
```

Đo vật tư trên BOQ 3.000 công tác (trong `docker/`; tự dọn khi xong):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/materials_check.py
```

Đo cảnh báo, sức khỏe, danh mục trên 50 dự án tạm (trong `docker/`; script tự dọn khi xong, `reset` để dọn nếu bị ngắt):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -e PERF_PROJECTS=50 -e PERF_TASKS=200 -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/alerts_check.py
```

Chạy ngay các việc theo lịch của M7 (bình thường chạy lúc 06:00, mỗi giờ, 07:00, thứ Hai 07:00):

```bash
docker compose exec backend bench --site pm.localhost execute project_manager.project_manager.services.alerts.run_daily
```

```bash
docker compose exec backend bench --site pm.localhost execute project_manager.project_manager.services.digest.daily
```

**M12, lưu trữ hồ sơ.**
- Dữ liệu mẫu: sau dữ liệu mẫu của lõi và lớp thi công, chạy `execute pm_archive.pm_archive.setup.demo.up`. Gỡ thì `demo.down` của lưu trữ trước: một dự án có hồ sơ đã nộp lưu thì không xóa được.
- Kịch bản trình duyệt: quản lý dự án, người lưu trữ, điện thoại. Chạy từ gốc repo; nó đổi dữ liệu mẫu (nộp lưu một hồ sơ), nên muốn chạy lại thì gỡ rồi dựng lại dữ liệu mẫu của lưu trữ.

```bash
cd scripts/e2e/ui && node archive_flow.mjs
```

Đo lưu trữ trong `docker/` (tự dọn khi xong):
- một dự án với 2.000 ảnh thật trong MinIO và 300 tài liệu: lập hồ sơ, nộp lưu, kiểm toàn vẹn;
- 15.000 hồ sơ, 1,5 triệu tài liệu: danh sách lưu trữ, tìm, mục lục.

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -e PERF_PHOTOS=2000 -e PERF_FILES=15000 -e PERF_ITEMS=1500000 -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/archive_check.py
```

Một lớp ngành mới (như `pm_archive`) đến site đã có qua `create-site`: nó cài các app trong `PM_INSTALL_APPS` mà site chưa có. Chạy `scripts/bootstrap` là đủ.

**M11, quy mô đầy đủ** trên site riêng `perfpm.localhost` (tên phải bắt đầu bằng `perf`; tạo site bằng `create-site` và `setup-site` với `FRAPPE_SITE_NAME=perfpm.localhost`). Lần lượt: 1 triệu việc (khoảng 2 phút), thêm 5 triệu trao đổi, 2 triệu ảnh, 100 nghìn phiếu kho, 500 người (khoảng 9 phút), rồi đo. Cần chừng 10 GB đĩa:

```bash
docker compose exec -T -e PERF_SITE=perfpm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - seed < ../scripts/perf/volume_check.py
```

```bash
docker compose exec -T -e PERF_SITE=perfpm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - extra < ../scripts/perf/volume_check.py
```

```bash
docker compose exec -T -e PERF_SITE=perfpm.localhost -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - measure < ../scripts/perf/volume_check.py
```

Xong thì xóa site: `docker compose exec backend bench drop-site perfpm.localhost --db-root-password <MARIADB_ROOT_PASSWORD> --force`.

**M11, 200 người báo tiến độ cùng lúc** qua nginx (tạo dự án và 200 người tạm, mật khẩu ngẫu nhiên không in ra, tự dọn khi xong). Chạy được trên site dev hoặc bản diễn tập prod (`python scripts/prod_compose.py exec -T ...`):

```bash
docker compose exec -T -e PERF_SITE=pm.localhost -e PERF_BASE=http://frontend:8080 -e PERF_USERS=200 -e PERF_ROUNDS=3 -w /home/frappe/frappe-bench/sites backend /home/frappe/frappe-bench/env/bin/python - < ../scripts/perf/load_progress.py
```

**Sao lưu, khôi phục trên máy dev** (từ gốc repo; bỏ `--prod` nghĩa là dùng `docker/.env`). Chi tiết: [SAO_LUU_KHOI_PHUC.md](SAO_LUU_KHOI_PHUC.md).

```bash
scripts/backup.sh
```

```bash
scripts/restore.sh backups/pm.localhost-<ngày-giờ>
```

**Diễn tập prod trên máy này:** xuất repo sang thư mục mới (`git ls-files -co --exclude-standard`), tạo `docker/.env.prod` với stack, cổng, site `*.test` riêng, rồi chạy `PM_REHEARSAL=1 scripts/deploy_prod.sh` ([DEPLOYMENT.md](DEPLOYMENT.md#8-diễn-tập-trên-máy-thử)). Smoke của bản đó: `PM_ENV_FILE=docker/.env.prod python scripts/e2e/smoke_http.py`.

## Lưu ý

- **Git Bash trên Windows** đổi đường dẫn dạng `/home/...` trong tham số lệnh: đặt `MSYS_NO_PATHCONV=1` khi gọi `docker exec -w /home/...` hoặc truyền đường dẫn container. `scripts/bootstrap.sh` đã đặt sẵn.
- **Chạy script Python trong container**: truyền qua stdin (`docker compose exec -T backend env/bin/python - < file.py`); `/tmp` của máy không chia sẻ với container.
- **Worker và scheduler** ở chế độ local không tự nạp lại code: build lại image hoặc dùng `--dev`.
- **Đường dẫn test** là `project_manager.tests.test_x` (gói app), không phải gói module.
- **Không sửa DocType JSON khi đang chạy bộ test**: dev-watcher sẽ migrate giữa chừng và làm hỏng các module test sau.
- **MariaDB 11.8** cần `innodb_snapshot_isolation=OFF` (đã đặt trong `docker/mariadb/my_custom.cnf`), nếu không sẽ gặp lỗi 1020 "Record has changed since last read".
- **Jinja của Frappe v16 không tự escape**: luôn dùng `| e` hoặc `{% autoescape true %}`; dữ liệu JSON nhúng vào `<script>` dùng `services/web.inline_json`.
- Không ghi secret vào code, tài liệu hay log; chỉ dùng tên biến môi trường.
- **Màn hình của lớp ngành** nằm ở `apps/<app>/frontend/` (`pm-module.js`, `src/`, `tests/*.layer.test.js`), import lõi qua `@pm`. `spa-watch` gắn thư mục `apps/pm_construction` vào `/pm_construction`; sau khi thêm tệp mới cho `pm-module.js` thì khởi động lại `spa-watch`.
- **Bộ sinh DocType (gen_doctypes) viết controller rỗng trước:** dev-watcher có thể migrate ngay lúc đó và bỏ qua `on_doctype_update`. Thấy thiếu index thì chạy `frappe.reload_doctype(dt, force=True)`.
- **MinIO:** cấu hình nằm trong `common_site_config.json` (`pm_minio_*`, do `configurator` ghi). Test dùng kho trong bộ nhớ (`tests/helpers.memory_store`) nên không để lại tệp; chỉ test tìm kiếm dùng Meilisearch thật, với chỉ mục riêng.
- **Service worker:** `/pm/sw.js` đổi theo mỗi bản build nên trình duyệt tự cập nhật. Khi thử offline bằng DevTools, nhớ tải lại một lần khi có mạng để worker giữ trang.
- **Realtime cần đúng header:** nginx gửi `Origin` và `Host` là `http://<site>:8000` cho `/socket.io`, và backend mang tên site trên mạng Docker (xem `docker/Dockerfile`, `docker-compose.yml`). Thiếu một trong hai thì Socket.IO báo "Invalid origin" hoặc "Unauthorized".
- **`retry_on_deadlock(fn)` chạy `fn()` ngay:** truyền `lambda: ...`, đừng dùng như decorator.
- **Chèn hàng loạt vào bảng autoincrement** phải tự xin số: `services/queries.reserve_ids` (Frappe lấy số từ sequence riêng của DocType, bảng không tự tăng).
- **Xem ảnh chụp của kịch bản trình duyệt** (`scripts/e2e/ui/out/`): nhiều lỗi giao diện test không bắt được, như màu chú giải hay thanh Gantt co lại khi kéo.
- **Tên lớp CSS trong component có `scoped` vẫn khớp theo tổ tiên:** tránh các tên trùng Tailwind như `.grid`.
- **Frappe lưu các tệp cùng nội dung chung một URL:** test cần hai ảnh "khác nhau" phải dùng nội dung khác nhau.
- **Heredoc dài có dấu nháy làm hỏng công cụ Bash của Claude:** ghi tệp bằng Write rồi chạy.
- **Ngày của Task trong ERPNext v16 là Datetime** (`exp_start_date`, `exp_end_date`): so sánh bằng `getdate`, ô `type="date"` lấy 10 ký tự đầu.
- **Test có `frappe.db.rollback()` toàn phần** (ví dụ job xử lý lỗi) phải mock `frappe.db.rollback`, nếu không savepoint của `PMTestCase` mất và test sau lỗi.
- **Cảnh báo trên site dev:** khóa "đã báo" nằm trong Redis một ngày (`pm_alert_sent|site|cảnh báo|bậc|người`), không lùi lại theo transaction. Test chạy trên site dev có thể đánh dấu đã báo cho cảnh báo thật của site; site mới cài không bị.
- **Lỗi quyền có câu cụ thể:** dùng `frappe.throw(_("..."), frappe.PermissionError)`. `raise frappe.PermissionError(...)` không gửi câu về giao diện, nên người dùng chỉ thấy câu chung "Bạn không có quyền…".
- **Test của lớp ngành dùng thư viện của lõi** (`@vue/test-utils`, `vue`): chúng phải có trong `resolve.dedupe` của `vite.config.js`.
- **Kho, đề xuất, phiếu kho của ERPNext bị thu hẹp theo dự án cho nhân viên của hệ thống** (`constants.STOCK_SCOPED`). Thủ kho cần vai trò "Stock User" (được gán khi thêm vào dự án với vai trò Thủ kho) mới mở được Desk kho.
- **`frappe.get_list` của v16 không nhận `order_by` có hàm** (ví dụ `field(state, ...)`): sắp xếp trong Python.
- **Vào vai người dùng mẫu không cần mật khẩu:** quản trị gọi `frappe.core.doctype.user.user.impersonate` (kịch bản `pilot_flow.mjs` làm vậy). Người đó nhận một thông báo "đã có người vào vai".
