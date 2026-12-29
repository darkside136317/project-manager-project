# M13 — Giao diện cho doanh nghiệp, tổ chức

## 1. Bối cảnh và lựa chọn

Sau M12, hệ thống đã đủ chức năng (19 phân hệ, 131 chức năng). Giao diện SPA `/pm` được dựng dần theo từng mốc nên còn ba vấn đề:
- mang màu riêng của một công ty xây dựng (navy + hổ phách, viết cứng);
- trang chủ chỉ là lưới lối tắt;
- mỗi màn hình tự trình bày theo một kiểu.

Khảo sát chi tiết trên mã nguồn và 61 ảnh e2e đã chỉ ra các điểm sau:
- 22 tab dự án nằm trên một hàng cuộn ngang;
- chưa có hộp "Chờ tôi duyệt";
- bảng không thống nhất;
- chữ trên huy hiệu không đạt WCAG AA (2,1–3,6:1);
- email bị in vào ô địa chỉ ở đầu trang báo cáo.

Người dùng đã chốt:

| Câu hỏi | Lựa chọn |
|---|---|
| Thương hiệu | **Mỗi công ty tự đặt** logo, màu chủ đạo, tên (D22) |
| Phạm vi | **Làm toàn diện**, khoảng 6 tuần, chia U1–U7 |
| Mẫu in | **Cả hai**, chọn trong cài đặt: đầu trang doanh nghiệp có logo, hoặc thể thức NĐ 30/2020 |
| Phong cách | **Sáng, trung tính**: thanh bên sáng, màu thương hiệu chỉ ở điểm nhấn |

Các giai đoạn:

| | Nội dung | Trạng thái |
|---|---|---|
| U1 | Hệ thống thiết kế v2: token, mật độ, font, thành phần, trang mẫu | ✅ Xong |
| U2 | Thương hiệu theo công ty, manifest, trang đăng nhập, đầu trang in (D22) | ✅ Xong (cùng U1 trong f64842d) |
| U3 | Khung và điều hướng: breadcrumb, thanh bên thu gọn, dự án ghim, nhóm tab (D24) | ✅ Xong (d64126e) |
| U4 | `DataTable` v2, thanh lọc chung, form và drawer | ✅ Xong (5156cc3) |
| U5 | Trang làm việc theo vai trò, hộp "Chờ tôi duyệt" (D23) | ✅ Xong (a86ac36) |
| U6 | Rà từng màn hình, màu biểu đồ | ✅ Xong (a97767b) |
| U7 | Tiếp cận (axe), tải lười, tài liệu | ✅ Xong (44a4d41) |

**Ràng buộc chung cho mọi giai đoạn:**
- Không đổi URL hay slug tab.
- Giữ nguyên nhãn, vai trò ARIA và `data-*` mà e2e và vitest dùng.
- Ở 390 px không có màn hình nào cuộn ngang.
- Lớp ngành vẫn cắm vào như cũ.
- Không sửa mã ERPNext/Frappe.
- Không dùng CDN.

## 2. U1 — Hệ thống thiết kế v2

### Token (`frontend/src/styles/tokens.css`)

- **Một file chứa mọi token**, cả giao diện tối (trước đây phần tối nằm trong `app.css`) và hai mức mật độ.
- **Bảng màu trung tính:**
  - chữ: `ink #1c2433`, `ink-soft`, `muted #566174`; `subtle` chỉ dùng cho placeholder, chữ bị khóa và trang trí;
  - nền trang `#f4f6f9`, mặt thẻ trắng.
- **Màu thương hiệu mặc định:** xanh `#1d4ed8`, kèm `primary-hover`, `primary-soft` và **`on-primary`** (màu chữ đặt trên nền thương hiệu). U2 sẽ cho server ghi đè bốn biến này bằng màu của công ty.
- **Màu trạng thái:** `success`, `warning`, `danger`, `info` dùng sắc đậm đạt 4,5:1 trên nền trắng *và* trên nền `-soft` của chính nó. Vì vậy không cần thêm biến `-fg` riêng: mọi chỗ đang dùng `text-danger` hay `badge-warning` tự đạt chuẩn mà không phải sửa markup. Thêm `on-danger` cho chữ trên nền đỏ.
- **Giao diện tối:** màu thương hiệu sáng `#60a5fa`, chữ trên nó tối (`on-primary #0b1220`). Trước đây chữ trắng trên `#4b8bd1` chỉ đạt 3,5:1.
- **Thanh bên:** có nhóm token riêng `--pm-sidebar-*`, nền sáng, viền phải. Phần cấu trúc (thu gọn, dự án ghim) để U3.
- **Hình khối:** bo góc 6/8/12 px, bóng nhẹ hơn; bỏ các token `glass`, `glow`, `gradient`, `brand-navy`.
- **Tên biến:** giữ `--pm-primary*` làm tên chuẩn. Tailwind và khoảng 50 chỗ trong mã đang đọc tên này, nên không đặt bí danh `--pm-brand*` như dự kiến trong kế hoạch.

### Mật độ

- `html[data-density="compact|comfortable"]` quyết định chiều cao ô nhập và nút (34/38 px), đệm ô bảng và đệm thẻ.
- Mặc định "Gọn" khi màn hình rộng từ 1024 px, "Thoáng" trên điện thoại. Mặc định không được lưu như một lựa chọn: người dùng đổi thiết bị thì mặc định đổi theo.
- `lib/theme.js` được thay bằng `lib/prefs.js` (theme và density). Menu tài khoản có thêm mục "Hiển thị gọn" (`menuitemcheckbox`).

### Kiểu chữ

- Inter Variable (OFL 1.1, gói `@fontsource-variable/inter` 5.3.2) do `src/styles/font.css` khai báo.
- Chỉ lấy hai subset: latin (48 KB) và vietnamese (10 KB). Vite đóng gói chúng vào `public/spa/assets`, nên chạy được offline và không cần CDN.
- Segoe UI và font hệ thống vẫn là font dự phòng.
- `font-feature-settings: "cv11", "ss01"` cho số 1 dạng thẳng và các chữ số dễ phân biệt.
- Bảng dùng `tabular-nums`.

### Lớp thành phần (`frontend/src/styles/app.css`)

- **Giữ nguyên mọi lớp đã có**, nên các màn hình cũ không phải sửa.
- **Thêm mới:**
  - `btn-sm`, `btn-soft` (nền thương hiệu nhạt);
  - `card-flat`, `card-body`, `section-title`;
  - `kpi`, `kpi-label`, `kpi-value`, `kpi-note`;
  - `toolbar`, `num`.
- **`badge`:** `white-space: nowrap`, nên "Chờ nộp lưu" không còn bị xuống dòng.
- **`label` và đầu bảng:** bỏ chữ in hoa giãn cách, chuyển sang chữ thường cỡ 12–13 px.
- **`input`:** khi focus có viền và vầng sáng màu thương hiệu.
- **Ô nhập, nút và ô bảng** lấy kích thước từ biến mật độ.
- **Chữ trên nền màu:** các chỗ ghép `bg-primary text-white` hoặc `bg-danger text-white` (avatar, nút bật/tắt trong Trao đổi, Dòng thời gian, BOQ, Nhật ký, số đếm chuông, nút xóa ảnh) đổi sang `text-on-primary` / `text-on-danger`.
- **Tailwind** (`tailwind.config.js`) có thêm `on-primary`, `on-danger`; font `Inter Variable` đứng đầu danh sách.

### Trang mẫu thành phần

- `/pm/_mau-giao-dien` (`pages/StyleGuidePage.vue`) bày đủ thành phần trên một trang: màu, chữ, nút, ô nhập, nhãn trạng thái, thẻ số liệu, bảng, trạng thái trống. Có nút đổi giao diện và mật độ ngay trên trang.
- Chỉ quản trị viên mở được: route có `meta.admin`, `routeAllowed()` kiểm `boot.user.is_admin`. Trang không có trên thanh bên.
- Đây là route đầu tiên tải lười (`() => import()`), thành chunk riêng 7,5 KB.

## 3. Kiểm tra U1

- **vitest:** 286/286 đạt (trước: 228). `tests/tokens.test.js` mới kiểm:
  - mọi cặp chữ/nền đạt 4,5:1 ở cả hai giao diện: chữ thường, chữ phụ, màu thương hiệu, 4 màu trạng thái trên mặt thẻ và trên nền nhạt của chính nó, chữ trên nền thương hiệu và nền đỏ, chữ trên thanh bên;
  - placeholder đạt 3:1;
  - mọi token Tailwind đọc đều có giá trị;
  - mức "Gọn" nhỏ hơn mức "Thoáng";
  - mật độ mặc định và việc ghi nhớ lựa chọn.

  `tests/boot.test.js` có thêm kiểm tra: trang mẫu chỉ mở cho quản trị viên.
- **Build** (`vite build`): CSS 37,5 KB (gzip 8,6 KB), hai file font 58,7 KB. JS chính 771,6 KB (gzip 228,9 KB) như trước; việc tách chunk thuộc U7.
- **Kịch bản mới `scripts/e2e/ui/ui_tour.mjs`:**
  - chỉ đọc, đi qua 12 màn hình chính ở 4 cấu hình (sáng/tối × máy tính 1366 px gọn / điện thoại 390 px thoáng);
  - kiểm `data-theme`, `data-density`, không cuộn ngang trên điện thoại, không có lỗi trên trang;
  - ảnh lưu ở `out/ui/<giao diện>-<thiết bị>/`.

  Lần chạy cuối: 48 ảnh, đạt hết.
- `scripts/ci/check_repo.py`: 0 lỗi.
- **Bước SPA của Dockerfile** (`docker build --target spa`) từ bản làm việc: `npm ci` sạch trên Linux với lockfile mới, 286/286 test, build đạt. Phía Python không đổi trong U1.

## 4. Kết quả các kịch bản e2e

| Kịch bản | Kết quả |
|---|---|
| `forms_flow`, `schedule_flow`, `discussion_flow` | Đạt |
| `construction_flow` | Lần đầu **không đạt**: màn Nghiệm thu trên điện thoại rộng 401 px. Nguyên nhân là `white-space: nowrap` mới thêm vào `.btn` khiến nút nhãn dài ("Biên bản nghiệm thu giai đoạn, bộ phận…") không xuống dòng. Đã bỏ dòng đó; chạy lại đạt |
| `ui_tour` | Lần đầu bắt được trang mẫu cuộn ngang ở 390 px (dòng số dùng `.num` không xuống dòng; lưới bọc trang có cột `auto` bị bảng kéo rộng). Đã sửa (`grid-cols-1`); chạy lại đạt |
| `people_flow` | 2 kiểm tra **không đạt**: xung đột cần trục, năng suất tổ. Cả hai đọc thẳng API theo cửa sổ thời gian (6 tuần từ thứ Hai này, 4 tuần gần nhất), trong khi dữ liệu demo tạo từ tháng 11. Đây là dữ liệu cũ theo ngày, không liên quan giao diện. Cần dựng lại demo |
| `pilot_flow`, `site_flow`, `control_flow`, `archive_flow` | Chưa chạy: các kịch bản này đổi dữ liệu demo, phải dựng lại demo trước và sau khi chạy. Sẽ chạy cả 10 kịch bản cùng một lần dựng lại demo vào cuối U3, khi điều hướng thay đổi (rủi ro chính với e2e) |
| `gantt_perf` | Chưa chạy (cần seed dự án lớn riêng; U1 không đổi logic vẽ) |

Không có nhãn, vai trò ARIA hay thuộc tính `data-*` nào bị đổi trong U1.

## 5. U2 — Thương hiệu theo công ty (D22)

### Dữ liệu (PM Settings)

Hai mục mới đứng đầu màn "Thiết lập hệ thống":

| Mục | Trường | Để trống thì |
|---|---|---|
| Nhận diện thương hiệu | Tên hiển thị | tên công ty trong ERPNext |
| | Tên ngắn (≤ 12 ký tự, dưới biểu tượng trên điện thoại) | cắt từ tên, bỏ phần "Công ty Cổ phần…" |
| | Màu chủ đạo, màu nhấn | xanh mặc định; không có màu nhấn riêng |
| | Logo, logo cho giao diện tối, biểu tượng ứng dụng | logo công ty trong ERPNext; biểu tượng mặc định theo màu chủ đạo |
| | Dùng logo và tên ở trang đăng nhập (bật sẵn) | |
| Đầu trang in | Kiểu: "Doanh nghiệp" / "Cơ quan nhà nước (NĐ 30/2020)" | Doanh nghiệp |
| | Cơ quan chủ quản, địa danh (chỉ hiện với kiểu NĐ 30) | |
| | Địa chỉ, điện thoại, email, mã số thuế | lấy từ Company và địa chỉ chính của công ty |

Bốn trường ẩn `icon_192`, `icon_512`, `icon_maskable`, `icon_apple` giữ đường dẫn các biểu tượng đã vẽ.

### Service `services/branding.py`

- **`brand()`** ghép thiết lập với Company, cache trong Redis. Cache bị xóa khi lưu PM Settings, Company hoặc Address (`doc_events`).
- **`palette(màu)`** tính các sắc độ cho cả hai giao diện, luôn đạt 4,5:1:
  - giao diện sáng: làm đậm dần màu đến khi chữ trắng trên nó *và* chính nó trên nền nhạt (tint 92 %) đều đọc rõ;
  - giao diện tối: làm sáng dần đến khi nó đọc rõ trên hai mặt nền tối và trên nền nhạt tối (tint 80 %); chữ trên nó tối.

  Ví dụ: cam `#f59e0b` thành `#935f07` ở giao diện sáng, giữ nguyên ở giao diện tối; đỏ `#e11d48` thành `#cf1b42`. Màn thiết lập báo khi màu bị đổi.
- **`css()`** chỉ nhận giá trị đã kiểm `#rrggbb`, nên không có gì người dùng gõ lọt vào CSS.
- **Biểu tượng ứng dụng** (`services/icon_art.py`, Pillow): khi đổi màu, màu nhấn hoặc ảnh biểu tượng, server vẽ 4 cỡ (192, 512, maskable 512 với vùng an toàn 80 %, 180 cho iOS) thành file public, tên kèm mã băm nội dung. Không có thương hiệu thì dùng 4 file mặc định trong `public/icons`.
- **Trang đăng nhập** của Frappe đọc logo và tên từ Website Settings. Khi bật "Dùng logo và tên ở trang đăng nhập", server ghi `app_logo` (logo, hoặc biểu tượng ứng dụng khi chưa có logo), `app_name`, `favicon` vào Website Settings: lúc lưu thiết lập và sau mỗi lần migrate. Tắt đi thì chỉ xóa những giá trị chính nó đã ghi; giá trị quản trị viên tự đổi được giữ lại. Không chèn CSS hay sửa mã của Frappe.

### Đưa ra giao diện

- **`www/pm.html`** chèn `<style id="pm-brand">` ngay sau CSS của SPA, thẻ meta `theme-color`, favicon và apple-touch-icon theo thương hiệu, nên màu đúng từ lần vẽ đầu tiên, không bị nháy. Tiêu đề tab là tên công ty.
- **Manifest PWA** không còn là file tĩnh (`public/manifest.json` đã xóa) mà là endpoint `api/boot.manifest` (GET, cho cả khách, `application/manifest+json`): tên, tên ngắn, màu, biểu tượng theo thương hiệu.
- **Boot data** có khóa `brand`. `lib/brand.js` giữ nó dạng reactive và chứa bản JS của `palette()`/`css()`; test hai bên kiểm cùng một bảng màu tham chiếu.
- **Thanh bên** hiện logo (bản tối khi dùng giao diện tối), hoặc chữ viết tắt trên nền màu thương hiệu: "Công ty TNHH Một thành viên An Phát" thành "AP"; có tên ngắn do quản trị viên đặt thì lấy theo tên ngắn.
- **Màn thiết lập** có khung "Xem trước nhận diện" (thanh bên thu nhỏ, nút, liên kết, nhãn), cảnh báo khi màu bị làm đậm, nút "Về mặc định". Màu đổi trên toàn trang ngay khi gõ; rời trang mà không lưu thì trả lại màu cũ; lưu xong thì áp thương hiệu mới mà không cần tải lại trang.
- **Form chung** vẽ được hai kiểu trường mới:
  - Color: ô chọn màu cạnh ô gõ mã hex;
  - Attach Image: ảnh xem trước trên nền ô caro, nút "Tải ảnh"/"Đổi ảnh"/"Bỏ ảnh".

  Ảnh đi qua endpoint mới `api.crud.upload_image`: chỉ cho trường Attach Image của màn đã đăng ký, người tải phải có quyền sửa bản ghi, chỉ nhận PNG/JPG/WebP (không SVG vì SVG public có thể chứa script), tối đa 2 MB và 4096 px mỗi chiều, Pillow kiểm ảnh có hỏng không. File lưu public, gắn với bản ghi. Khi lưu thiết lập, ảnh đã tải lên cho trường logo hay biểu tượng mà không còn được dùng (đã thay, hoặc tải lên rồi không lưu) bị xóa.
- **Service worker:** biểu tượng thương hiệu được cache vĩnh viễn (tên theo nội dung), logo cache kiểu network-first để thanh bên vẫn đúng khi offline.
- **Đăng xuất** chuyển về `/login?redirect-to=/pm` (trước đây là `/dang-nhap`, trang không tồn tại, trả 404).

### Bản in

- Partial chung `templates/pm_print_header.html`, dùng cho bản in báo cáo (cả mục lục hồ sơ của `pm_archive`) và bản in biểu mẫu:
  - *Doanh nghiệp:* logo bên trái; tên in hoa, địa chỉ, điện thoại, email, mã số thuế bên phải; gạch chân màu thương hiệu;
  - *NĐ 30/2020:* cột trái là cơ quan chủ quản (chữ đứng) và tên cơ quan (đậm) có gạch dưới; cột phải là Quốc hiệu và Tiêu ngữ có gạch chân; dòng "Địa danh, ngày … tháng … năm …" in nghiêng. Ngày dưới 10 và tháng 1, 2 có số 0 đứng trước, đúng Phụ lục I của nghị định.
- `unit_header()` lấy từ `brand()`. Lỗi cũ email bị in vào ô địa chỉ đã hết.
- Hai mẫu in cùng dùng họ font `Times New Roman` → `Liberation Serif` → `DejaVu Serif`. Image Docker cài thêm `fonts-liberation2`: Liberation Serif có cùng độ rộng chữ với Times New Roman, nên PDF ngắt trang giống bản in từ trình duyệt.
- Biểu mẫu đã duyệt vẫn giữ PDF đã đóng băng; chỉ bản in mới mang đầu trang mới.

### Dữ liệu demo

`setup/demo.py` đặt màu chủ đạo xanh mòng két `#0f766e`, không đặt logo, để thanh bên hiện chữ viết tắt. Chỉ đặt khi chưa có màu; `down` chỉ gỡ đúng màu đó.

### Lỗi có từ trước, sửa trong U2

- **Partial không được escape.** Template được `include` không thừa hưởng `{% autoescape %}` của trang chứa nó; test `test_text_is_escaped` bắt được. Partial tự bật autoescape.
- **Đọc tệp nhị phân sai.** Frappe 16 `File.get_content()` thử giải mã mọi tệp bằng utf-8, rồi windows-1250, rồi windows-1252. Một ảnh hoặc PDF nhỏ không có byte "cấm" của hai bảng mã này bị trả về dạng chuỗi; mã cũ `.encode()` lại thành UTF-8, nên ra bytes sai. Lỗi ảnh hưởng ảnh và chữ ký trong bản in biểu mẫu, PDF biểu mẫu đã đóng băng khi đọc lại, gói hồ sơ khi đọc manifest, và tệp tài liệu khi niêm phong ở `pm_archive` (băm SHA-256 trên bytes sai). Nay mọi chỗ đọc bằng `get_content(encodings=())` (bytes nguyên gốc); test `test_pictures_come_back_byte_for_byte` giữ lỗi không quay lại. Về lý thuyết, hồ sơ niêm phong trước bản sửa này mà có tệp nhỏ bị đọc sai sẽ báo sai lệch khi kiểm tra toàn vẹn. Đã kiểm trên site dev (chỉ đọc): 5 tệp đã niêm phong lấy từ tệp Frappe đều khớp mã băm với cách đọc mới.
- **Chữ ký trên bản in báo cáo nằm dọc.** wkhtmltopdf không hiểu flex, nên "Người lập biểu" và "Lãnh đạo đơn vị" bị xếp chồng lên nhau trong PDF. Nay dùng `display: table`.

### Lệch so với kế hoạch

- Ngoài các cỡ 192/512/180 trong kế hoạch, có thêm bản maskable 512 cho Android.
- Màu nhấn chỉ dùng cho điểm nhấn không phải chữ (thanh giữa của biểu tượng; vạch hôm nay trên Gantt sẽ làm ở U6).
- `scripts/ci/check_repo.py` có thêm luật: màu mặc định phải giống nhau ở `tokens.css`, `branding.py` và `scripts/ci/default_icons.py` (script vẽ lại 4 biểu tượng mặc định bằng cùng mã với server).

## 6. Kiểm tra U2

- **Python** (bench run-tests): lõi 343 + 21, `pm_construction` 58, `pm_archive` 21, đều đạt. Trong ba lần chạy lõi đầy đủ liên tiếp, hai lần đầu `tearDownClass` của `test_assignments` hết thời gian chờ khóa MariaDB (1205) khi xóa dữ liệu thử, lần thứ ba đạt hết. Chạy riêng module đó thì đạt 11/11. Đây là lỗi chập chờn: trên site dev, worker thật chạy cùng lúc các job `rollup.process` do test đẩy vào hàng đợi. Module này không đụng tới phần thương hiệu, và chưa xác định được lỗi có từ trước U2 hay không.
  - `tests/test_branding.py` mới (25 test): bảng màu tham chiếu (trùng với vitest); 300 màu ngẫu nhiên đều đạt 4,5:1 ở mọi cặp; CSS chỉ nhận mã hex; tên ngắn; giá trị thiếu lấy từ Company và địa chỉ chính; cache xóa khi lưu; giá trị sai bị từ chối; 4 biểu tượng được vẽ đúng cỡ và bị dọn khi bỏ thương hiệu; trang đăng nhập nhận rồi trả lại giá trị; trang `/pm` mang sẵn màu; manifest cho khách; endpoint `brand` chỉ cho nhân sự; tải ảnh (PNG/JPG nhận; SVG, GIF, ảnh hỏng, ảnh quá lớn bị từ chối; chỉ trường Attach Image, chỉ người có quyền sửa); ảnh đọc lại đúng từng byte; ảnh bị thay hoặc chưa từng lưu được dọn; đầu trang in hai kiểu, có và không có logo; ngày theo NĐ 30; chữ người dùng gõ được escape.
  - `test_security.py`: manifest là endpoint duy nhất được mở cho khách (danh sách `PUBLIC`), chỉ nhận GET và chỉ trả đúng các khóa của manifest.
- **vitest:** 299/299 đạt (U1: 286). `tests/brand.test.js` mới (13 test): bảng màu tham chiếu, 200 màu ngẫu nhiên, làm tròn giống server, CSS, chữ viết tắt, xem trước rồi trả lại màu, logo theo giao diện, ô màu, ô ảnh (tải lên, từ chối SVG, chờ bản ghi được lưu), khung xem trước, màn thiết lập áp thương hiệu sau khi lưu và trả màu cũ khi rời trang.
- **Kịch bản mới `scripts/e2e/ui/brand_flow.mjs`** (21 kiểm tra, đạt hết): đặt tên, màu (trang đổi màu ngay khi gõ), tải logo, lưu; thanh bên có logo và tên; trang `/pm` mang sẵn màu, theme-color, tiêu đề tab; manifest và biểu tượng 192 px theo thương hiệu; giao diện tối dùng bản sáng hơn của màu; bản in kiểu doanh nghiệp có logo, địa chỉ, mã số thuế; PDF; bản in kiểu NĐ 30; trang đăng nhập có logo; điện thoại không cuộn ngang; về mặc định thì chữ viết tắt thay logo, màu xanh trở lại. Cuối kịch bản trả lại thiết lập cũ. Ảnh ở `out/brand/`.

  Frappe 16 không in tên ứng dụng lên trang đăng nhập (tiêu đề luôn là "Login"), nên kịch bản kiểm `app_name` trong Website Settings thay vì tìm tên trên trang.
- **Kịch bản cũ:** `forms_flow` 19/19 (gồm PDF đã duyệt giữ nguyên qua các lần tải), `discussion_flow` 27/27, `schedule_flow` 28/28, `ui_tour` đạt hết. Các kịch bản còn lại vẫn để cuối U3 như đã ghi ở mục 4.
- **Bản in:** xuất PDF báo cáo ở cả hai kiểu, chuyển sang ảnh để xem. Font trong PDF là Liberation Serif; Quốc hiệu nằm trên một dòng; chữ ký "Người lập biểu" và "Lãnh đạo đơn vị" nằm ngang hàng.
- **Image Docker** dựng từ bản làm việc: cài `fonts-liberation2`, 299 test SPA chạy trên Linux, build đạt, không còn manifest tĩnh trong `public/spa`.
- `scripts/ci/check_repo.py`: 0 lỗi (có luật mới về màu mặc định). `scripts/ci/default_icons.py --check`: 4 biểu tượng mặc định khớp bản vẽ.
- **Site dev:** đã `migrate` để thêm các trường mới; thương hiệu áp lên trang đăng nhập sau migrate. Container dev được cài tạm `fonts-liberation2` để xem PDF; dựng lại image thì có sẵn.

## 7. U3 — Khung ứng dụng và điều hướng (D24)

### Thanh bên (`SidebarNav.vue`, `AppShell.vue`, `lib/nav.js` mới)

- **Nhóm mở độc lập:** mỗi nhóm mở hay đóng riêng và được nhớ trong trình duyệt (`pm-nav-open`). Trang đang xem tự mở nhóm của nó mà không đóng nhóm khác. Trước đây mở một nhóm thì mọi nhóm khác đóng lại.
- **Thu gọn trên máy tính:** thanh bên thu thành dải biểu tượng 72 px bằng nút "Thu gọn" ở đáy, trạng thái nhớ trong `pm-sidebar-folded`.
  - Mọi màn hình hiện thành biểu tượng có `title`; trình đọc màn hình vẫn đọc được tên.
  - Số việc cần xử lý thu thành một chấm màu.
  - Menu trượt trên điện thoại luôn hiện đầy đủ.
- **Dự án ghim:** mỗi người ghim tối đa 5 dự án, bằng nút "Ghim" ở đầu trang dự án.
  - Danh sách lưu trên server theo người, trong trường mới `pinned_projects` của PM Notification Preference (cùng chỗ với tùy chọn thông báo, như kế hoạch).
  - Danh sách đi kèm dữ liệu khởi động (`boot.pinned`) nên hiện ngay khi mở trang.
  - Mỗi dự án ghim có chấm màu sức khỏe.
- **Gần đây:** 3 dự án mở gần nhất mà chưa ghim. Danh sách lưu trong trình duyệt (`pm-recent`, tối đa 8 mục, tính cả công việc) và bị xóa khi đăng xuất.

### Thanh trên

- **Breadcrumb** (`nav "Vị trí"`) thay dòng tiêu đề.
  - Mặc định ghép từ mục thanh bên và tiêu đề trang, ví dụ "Công việc › Việc của tôi".
  - Trang có thể tự đặt breadcrumb (`pageCrumbs`); router xóa nó ở mỗi lần chuyển trang. Trang dự án dùng cách này: "Dự án › Nhà xưởng Tân Uyên › Gantt".
  - Trên điện thoại chỉ hiện mục cuối.
- **Ô tìm** rộng hơn: "Tìm hoặc đi tới… Ctrl K", hiện từ 768 px.
- **Nút sáng/tối** chuyển vào menu tài khoản thành mục "Giao diện tối" (`menuitemcheckbox`), cạnh "Hiển thị gọn".
- **Chiều cao cố định** 56 px (`h-14`), để các phần dính bên dưới căn đúng.

### Ctrl K (`CommandPalette.vue`)

- **Thứ tự kết quả:**
  1. Dự án ghim;
  2. Gần đây (dự án và công việc);
  3. Đi tới (các màn hình);
  4. Dự án: khi gõ từ 2 ký tự, tìm trên server theo tên hoặc mã (`projects.list_projects`, chờ 250 ms sau lần gõ cuối).
- **Gõ không dấu vẫn khớp:** "nha pho" ra "Nhà phố anh Minh". Phía server, collation `utf8mb4_unicode_ci` của MariaDB cũng so không dấu.
- **Không lặp:** mỗi dự án chỉ hiện một lần, kể cả khi vừa được ghim vừa mới mở.

### Trang dự án (`ProjectPage.vue`, `lib/work.js`, `modules.js`)

- **Nhóm tab (D24):** `TAB_GROUPS` gồm Tổng quan, Kế hoạch, Hiện trường, Kiểm soát, Nhân sự, Hồ sơ, Trao đổi; mỗi tab lõi có `group`.
  - Hợp đồng `projectTabs` chỉ thêm trường tùy chọn `group`. Tab của lớp ngành không khai nhóm thì vào nhóm của tab nó đứng sau (`after`).
  - `pm_construction` khai nhóm cho cả 7 tab. Chi phí chuyển sang đứng sau Ngân sách, trong nhóm Kiểm soát.
  - `pm_archive` giữ nguyên: tab "Hồ sơ lưu trữ" tự vào nhóm Hồ sơ. Đây là ví dụ sống cho lớp ngành viết trước U3.
- **Máy tính (từ 768 px):**
  - Hàng 1 là các nhóm, hàng 2 là các tab của nhóm đang mở. Nhóm chỉ có một tab trùng tên (Tổng quan, Trao đổi) thì không có hàng 2.
  - Bấm vào nhóm sẽ mở tab dùng gần nhất trong nhóm đó (trong lần xem này).
  - Phím ←, →, Home, End di chuyển trong một hàng.
  - Hai hàng dính dưới thanh trên khi cuộn.
  - URL và slug tab không đổi.
- **Điện thoại:** một ô chọn "Mục", các tab xếp trong optgroup theo nhóm.
- **Nhóm rỗng bị ẩn:** khi chỉ cài lõi thì không có nhóm Hiện trường. Kế hoạch có ý "ẩn nhóm khi mất quyền", nhưng tab hiện chưa lọc theo quyền nên điều này chỉ còn là ẩn nhóm rỗng.
- **Đầu trang gọn:** một thẻ gồm tên, mã · trạng thái, sức khỏe, người quản lý, thời gian, thanh tiến độ nhỏ (thực tế, có vạch kế hoạch) và nút Ghim.
  - Overview trả thêm `manager_name` cho người quản lý.
  - Bỏ liên kết "‹ Dự án" vì breadcrumb đã có.
- **Sửa kèm một lỗi cũ:** khi đổi tab, router xóa `pageTitle` mà trang không đặt lại, nên thanh trên hiện "Dự án" thay cho tên dự án. Nay tiêu đề được đặt lại theo từng tab.

### Server

- `services/projects.py`:
  - `pinned()` và `set_pin()`: kiểm quyền đọc dự án; giới hạn 5. Dự án đã ghim mà người đó không còn quyền đọc thì không được liệt kê và nhường chỗ cho ghim mới. Lần ghim đầu tiên tạo bản ghi tùy chọn của người đó, các mặc định thông báo vẫn bật.
  - Overview thêm `manager_name` và `pinned`.
- `api/projects.py`: `pins` (GET) và `set_pin` (POST), chỉ cho nhân sự.
- `api/boot.py`: dữ liệu khởi động có thêm `pinned`.
- `PM Notification Preference`: trường `pinned_projects` (Small Text, chỉ đọc).

### Lệch so với kế hoạch

- **Đầu trang dự án không dính khi cuộn**, chỉ hai hàng mục dính. Breadcrumb trên thanh trên đã mang tên dự án, và trên màn 1366×768 một đầu trang dính sẽ chiếm quá nhiều chiều cao.
- **Ctrl K tìm thêm dự án trên server.** Kế hoạch chỉ nêu dự án ghim và gần đây.
- **"Hồ sơ gần đây" là công việc mở gần đây**, mở từ ngăn kéo hoặc từ trang công việc.

### CI của commit f64842d (U1–U2)

- Bước "Tests of the three apps" của job clean clone không đạt; các job khác đều đạt (kiểm tĩnh, SPA, lõi chạy một mình). Log của job cần đăng nhập GitHub nên chưa đọc được.
- Đã dựng lại đúng các bước của job trên một site mới tinh trong bench dev, với mã hiện tại. Kết quả đạt hết: lõi 343 + 21, `pm_construction` 58, `pm_archive` 21. Site thử đã được xóa. Các bước:
  - `bench new-site` cài 4 app;
  - setup wizard và migrate, làm hai lần như bootstrap;
  - tắt developer mode như image thật;
  - chạy test 3 app theo đúng thứ tự CI.
- Nghi đây là lỗi khóa chập chờn 1205 ở `test_assignments` (mục 6), nhưng chưa xác nhận được.

## 8. Kiểm tra U3

- **Python:**
  - Lõi trên site dev: 348 + 21, gồm 5 test mới ở `test_pins.py` (ghim và bỏ ghim, giới hạn 5, chỉ dự án được đọc, dự án mất quyền thì nhường chỗ, lần ghim đầu giữ nguyên tùy chọn thông báo, dữ liệu khởi động có danh sách ghim).
  - Lượt đầu 2 test `test_branding` không đạt. Lý do: demo đặt màu thương hiệu nên PM Settings có sẵn bộ biểu tượng vẽ theo màu đó (`icon_192`…), mà `setUp` của test chỉ xóa các trường thương hiệu, không xóa biểu tượng. Đây là lỗi cách ly của test, không phải lỗi chức năng, vì lưu thương hiệu trống thì biểu tượng cũng về mặc định. Đã sửa `setUp`; chạy lại 21/21.
  - `pm_construction` 58, `pm_archive` 21, đạt trên site mới tinh (mục 7).
- **vitest:** 22 file, 315 test, gồm 16 test mới ở `tests/shell.test.js`: breadcrumb, gần đây và ghim, thanh bên thu gọn, nhóm tab (cả tab của lớp không khai nhóm), trang dự án, Ctrl K.
- **E2E:** dựng lại ba demo rồi chạy lần lượt 12 kịch bản.

  | Kịch bản | Kết quả |
  |---|---|
  | `ui_tour` | 81/81 |
  | `shell_flow` (mới) | 30/30 |
  | `brand_flow` | 21/21 |
  | `forms_flow` | 19/19 |
  | `schedule_flow` | 28/28 |
  | `discussion_flow` | 27/27 |
  | `people_flow` | 40/40. Hai lỗi ở mục 4 hết sau khi dựng lại demo, đúng như dự đoán là do dữ liệu cũ |
  | `construction_flow` | 19/20 trong lượt chạy liền, rồi 20/20 sau khi sửa. Kiểm tra tab dự án đổi theo nhóm (BOQ ở hàng tab, nhóm Hiện trường có Nhật ký, Nghiệm thu). Kiểm tra "Đã thi công 1,6%" đọc thẻ ngay khi thấy nhãn, nhãn có sẵn trước khi số liệu về nên khi server bận thì đọc được 0%. Nay chờ số liệu (tối đa 10 giây) |
  | `site_flow` | 33/33 |
  | `control_flow` | 36/37, rồi 37/37 sau khi sửa. Báo cáo EVM liệt kê 4 dự án thay vì 2, vì trên site dev còn hai dự án tạm "E2E MS Project …" đang mở do các lần chạy bị ngắt từ M10. Kiểm tra nay chỉ đếm dự án không phải dự án tạm |
  | `pilot_flow` | 23/23 |
  | `archive_flow` | 31/31 |

- **Kiểm repo:** `check_repo.py` 0 lỗi, ruff sạch. SPA build trong `spa-watch` không lỗi. Không build lại image vì U3 không đổi Dockerfile, `package.json` hay thư viện Python. Phần cài trên site mới đã kiểm ở mục 7.
- **Ảnh** (`scripts/e2e/ui/out/shell/`; `forms_flow` xóa cả thư mục `out/` khi bắt đầu, nên chạy `shell_flow` sau nó hoặc chạy riêng):
  - `01` tổng quan dự án với hàng nhóm;
  - `02` nhóm Kế hoạch;
  - `03` Ctrl K;
  - `04` thanh bên thu gọn;
  - `05` giao diện tối;
  - `06` điện thoại.

## 9. U4 — Bảng và biểu mẫu thống nhất

### Một bảng cho cả ứng dụng (`components/DataTable.vue` v2, `lib/table.js` mới)

Nâng cấp chính `DataTable`, không viết component thứ hai. `MasterList` vẫn gọi bằng `meta` như cũ (`metaColumns()` đổi meta của DocType thành cột có kiểu).

- **Cột có kiểu:** text, number, money, percent, date, datetime, status, user, progress, check.
  - Số tự căn phải, dùng `tabular-nums`; số, tiền và ngày không xuống dòng.
  - Định dạng tiếng Việt. Mỗi cột có thể tự tính giá trị (`value`) hoặc tự định dạng (`format`); slot `cell-<cột>` vẽ ô riêng.
- **Cuộn:** đầu bảng dính. Ở màn ≥ 1024 px bảng dài cuộn trong khung cao tối đa khoảng 72 % màn hình.
- **Cột dính:** cột đầu dính khi bật `sticky-first`; cột cuối (menu cột, thao tác) luôn dính bên phải.
- **Sắp xếp:** bấm tiêu đề cột, có `aria-sort`. Trang Dự án sắp ở server; Danh mục dự án sắp ở máy (`sortRows`: số theo giá trị, chữ theo thứ tự tiếng Việt, ô trống xuống cuối).
- **Chọn dòng:** ô chọn từng dòng và "Chọn tất cả", kèm thanh thao tác hàng loạt (slot `bulk`).
- **Ẩn/hiện cột:** menu "Chọn cột hiển thị", nhớ theo người dùng và theo bảng (localStorage `pm-cols:<người dùng>:<bảng>`). Cột đầu và cột `fixed` không ẩn được.
- **Trạng thái:** khung xương khi đang tải, `EmptyState` khi trống, dòng lỗi `role="alert"`. Bảng nhỏ trong thẻ dùng bản `compact` của `EmptyState`.
- **Hàng tổng:** ở chân bảng (`totals`); trên điện thoại là một thẻ "Cộng".
- **Điện thoại:** dưới 640 px bảng thành danh sách thẻ "nhãn: giá trị", bỏ các ô trống. Mỗi lúc chỉ vẽ một trong hai dạng (theo `matchMedia`), nên locator `.first()` của e2e không bắt nhầm bản bị ẩn.
- **Khác:**
  - Mật độ theo cài đặt chung (token hàng của U1).
  - Liên kết trong ô có màu liên kết.
  - Dòng nhóm của bảng cây có lớp `is-group`.
  - `rowAttrs` giữ các `data-*` mà e2e dùng.

### Thanh trên danh sách (`components/ListToolbar.vue`, mới)

- **Ô tìm** chờ ngừng gõ 300 ms mới tìm.
- **Nút "Bộ lọc"** mở popover dùng lại `FilterForm` trên một bản nháp; chỉ áp khi bấm "Áp dụng".
  - Bộ lọc đang dùng hiện thành chip, bỏ được từng cái; có "Xóa tất cả" khi nhiều hơn một.
- **"Chế độ xem":** lưu tìm kiếm cùng bộ lọc theo người dùng (localStorage, tối đa 12, trùng tên thì thay bản cũ), bấm để dùng lại.
- **Khác:** nút "Tải lại", danh sách nút xuất file (`exports`), và slot cho bộ lọc riêng của trang (trang Người dùng giữ ba ô chọn).

### Một nơi cho màu trạng thái (`lib/tone.js`)

- Có một bảng chung, cộng các miền: task, assignment, health, project, alert, form, template, control, risk, priority, load, document.
- Lớp ngành tự đăng ký miền của mình bằng `registerTones`: diary, boq, sheet (`pm_construction`) và archive (`pm_archive`).
- Các hàm cũ (`statusBadge`, `healthBadge`, `stateBadge`, `levelBadge`…) giữ nguyên tên nhưng gọi sang `tone.js`.
- `StatusBadge` nhận thêm `domain`.
- `DocumentsTab` bỏ bảng màu riêng.

### Màn hình đã chuyển

| Nhóm | Màn hình | Ghi chú |
|---|---|---|
| 1 | Dự án | Sắp xếp ở server; bộ lọc Tình trạng và Dự án mẫu nằm trong popover; Mã, Bắt đầu, Dự báo xong ẩn mặc định (bật lại ở menu cột) |
| 1 | Lưu trữ hồ sơ | Lọc theo Tình trạng, Năm; thẻ "Chờ nộp lưu" đặt luôn bộ lọc |
| 1 | Việc của tôi | Bảng thay danh sách; giữ thẻ số liệu và khối biểu mẫu chờ duyệt |
| 1 | Cảnh báo | Bảng thay cách nhóm theo dự án. Nút hiện chữ "Đã biết"; nhãn đầy đủ "Đã biết, đang xử lý" vẫn có cho trình đọc màn hình và e2e |
| 2 | Người dùng | Bảng và thanh lọc mới |
| 2 | Nhật ký hệ thống | 7 ô lọc gom vào popover và hiện thành chip; Loại dữ liệu chọn theo tên tiếng Việt, gửi lên server bằng tên DocType |
| 2 | Báo cáo | Kết quả trong bảng chung: cột STT khi có phân trang, hàng tổng, liên kết theo cột; ẩn cột được nhớ theo từng báo cáo |
| 2 | Danh mục dự án | Sắp xếp ở máy; cột của lớp ngành đi theo; cột tên dính khi cuộn ngang |
| 3 | Ngân sách | Ba bảng; bảng ngân sách đang dùng có hàng tổng |
| 3 | Chi phí | Cây hạng mục với dòng nhóm, hàng tổng, ẩn cột được |
| 3 | Vật tư | Bảng định mức so với thực tế theo từng công tác (dòng vượt định mức tô đỏ), bảng tồn kho |
| 3 | Máy | Bảng lịch đặt máy (nút hủy ở cột thao tác), bảng ca máy |
| 3 | Chấm công | Trên máy tính là bảng nhập công có hàng tổng; trên điện thoại là thẻ, mỗi công nhân một thẻ |

BOQ và Khối lượng công việc là lưới riêng nên giữ nguyên; kiểu của chúng đã đổi theo token ở U1.

### Form và ngăn kéo

- **`FieldInput`:**
  - Dấu `*` chỉ để nhìn (`aria-hidden`); ô bắt buộc có `aria-required`.
  - Lỗi, hoặc chữ hướng dẫn khi không có lỗi, nối với ô qua `aria-describedby`; ô lỗi có `aria-invalid`.
- **`FormRenderer`:**
  - Lưới `.form-grid` tự chia 2 cột khi mỗi cột được ít nhất 16rem, 1 cột trong ngăn hẹp hay trên điện thoại.
  - Section có nhiều cột giữ đúng cột của DocType. Trường cần cả bề ngang (bảng con, văn bản dài, ảnh) chiếm trọn một hàng.
- **`Drawer`:**
  - Thêm `size`: sm 440 px, md 560 px, lg 720 px; `width` vẫn dùng được khi cần một cỡ riêng. 19 chỗ đã đổi sang `size`.
  - `RecordDrawer` tự mở cỡ lg khi form có hơn 8 trường hoặc có bảng con, để form chia 2 cột.
  - Thanh Lưu/Hủy ở đáy đã có từ trước; nay có nền đặc.

### Server

- `list_projects(sort=…)`: `sort_order()` chỉ nhận một cột trong `SORTABLE` kèm `asc` hoặc `desc`. Mọi giá trị khác trở về "mới sửa trước". Chuỗi người dùng gửi không bao giờ vào thẳng SQL.

### Lệch so với kế hoạch

- **Thêm sắp xếp theo cột** (kế hoạch không nêu), vì bảng dự án và danh mục dự án cần.
- **`exports` của `ListToolbar` chưa màn nào dùng.** Nhật ký hệ thống giữ nút "Tải CSV" ở đầu trang; Báo cáo giữ các nút Excel, CSV, In, PDF vì e2e và hướng dẫn trỏ tới đó.
- **Ngăn kéo chưa chuyển hết nút sang thanh đáy.** Ngăn có form nhưng còn đặt nút trong thân: BOQ, Tài liệu, gửi báo cáo theo lịch. Để U6 làm khi rà từng màn hình. Các ngăn chỉ để xem (nhật ký, công việc) không cần thanh đáy.

## 10. Kiểm tra U4

- **Python** (site dev):
  - Lõi 349 + 21, gồm 1 test mới `test_project_list_sort` trong `test_work.py`: sắp theo cột hợp lệ cả hai chiều; giá trị lạ hoặc có SQL trở về thứ tự mặc định mà vẫn trả kết quả.
  - `pm_construction` 58, `pm_archive` 21.
- **vitest:** 23 file, 339 test. 24 test mới ở `tests/table.test.js`, gồm:
  - màu trạng thái theo miền, các hàm cũ, `registerTones`, `StatusBadge`;
  - định dạng ô, meta cũ của `MasterList`, nhớ cột ẩn, chế độ xem đã lưu;
  - `DataTable`: ô theo kiểu, sắp xếp và `aria-sort`, chọn dòng và thanh hàng loạt, menu cột, khung xương / trống / lỗi, hàng tổng, mở dòng, thẻ dưới 640 px;
  - `ListToolbar`: chờ ngừng gõ, bộ lọc nháp và chip, chế độ xem;
  - `sortRows` / `nextSort`, ba cỡ `Drawer`, aria của `FieldInput`, lưới 2 cột của `FormRenderer`, màu tài liệu.

  Các test cũ mount màn hình đã chuyển vẫn đạt, không phải sửa: Cảnh báo, Danh mục dự án, Ngân sách, Chi phí, Vật tư, Máy, Chấm công.
- **E2E:** dựng lại ba demo rồi chạy lần lượt 12 kịch bản, tất cả đạt ngay lượt đầu.

  | Kịch bản | Kết quả |
  |---|---|
  | `ui_tour` | 81/81 (không màn nào cuộn ngang ở 390 px) |
  | `shell_flow` | 30/30 |
  | `brand_flow` | 21/21 |
  | `forms_flow` | 19/19 |
  | `schedule_flow` | 28/28 |
  | `discussion_flow` | 27/27 |
  | `people_flow` | 40/40 (danh mục dự án, trùng lịch đặt máy) |
  | `construction_flow` | 20/20 |
  | `site_flow` | 33/33 (vật tư, ca máy, chấm công, chi phí) |
  | `control_flow` | 37/37 (ngân sách theo khoản mục, kết quả báo cáo, Excel/PDF) |
  | `pilot_flow` | 23/23 (danh mục dự án, cảnh báo trên điện thoại) |
  | `archive_flow` | 31/31 (sổ hồ sơ lưu trữ) |

- **Ảnh:** chụp ở 1366 px và 390 px mọi màn hình đã chuyển. Không có cuộn ngang, không có lỗi console.
- **Kiểm repo:** `check_repo.py` 0 lỗi; ruff (bộ luật của CI) sạch; SPA build trong `spa-watch` không lỗi.
  - Không build lại image, vì U4 không đổi Dockerfile, `package.json` hay thư viện Python.
  - Bốn file mới (`ListToolbar.vue`, `lib/table.js`, `lib/storage.js`, `tests/table.test.js`) đều được git theo dõi, không bị `.gitignore` bỏ qua.


## 11. U5 — Trang làm việc và hộp "Chờ tôi duyệt" (D23)

### Hook `pm_approvals` (`services/approvals.py`, mới)

- Một provider nhận `user` và trả một nhóm: `{type, label, icon, count, items}`. Mỗi mục có `title`, `project`, `project_title`, `since`, `route`, có thể thêm `note` (người gửi, số công…). Một provider cũng có thể trả nhiều nhóm, hoặc `None` khi không có gì.
- `group()` dựng nhóm: giữ 20 mục mới nhất, `count` vẫn là tổng số, tên dự án được điền sẵn. Nhóm rỗng thì bỏ.
- `waiting(user)` gọi provider của lõi trước (`CORE`, cùng cách lõi giữ sẵn các loại cảnh báo của mình), rồi tới các lớp (hook trong `hooks.py` của lớp, ghi trong `extensions.py`). Một provider lỗi chỉ bị ghi log và bỏ qua, trang vẫn mở.
- **Quy tắc:** provider quyết định ai thấy mục bằng đúng hàm mà endpoint thao tác gọi. Các kiểm tra trước đây viết thẳng trong endpoint nay tách thành hàm có tham số `user`, cả endpoint và provider cùng dùng:

  | Loại | Provider | Hàm kiểm quyền dùng chung | Endpoint |
  |---|---|---|---|
  | Công việc chờ duyệt | `tasks_to_review` | `progress.may_review` (mới) | `progress.review` |
  | Việc giao chờ nhận | `assignments_to_answer` | `assignments.is_own` (trước là `_own`) | `assignments.respond` |
  | Biểu mẫu chờ duyệt | `forms_to_approve` | `forms.waiting_for(user)`, `forms.may_approve` | `forms.approve` |
  | Phát sinh chờ quyết định | `changes_to_decide` | `control.may_decide` (mới) | `control.decide` |
  | Tài liệu chờ duyệt | `documents_to_approve` | `documents.may_approve(project, user)` | `documents.approve` |
  | Giai đoạn chờ chuyển | `phases_to_pass` | `phases.may_pass(project, user)` | `phases.pass_phase` |
  | BOQ chờ duyệt | `boqs_to_approve` | `boq.may_approve` (mới) | `boq.approve` |
  | Nhật ký chờ xác nhận | `diaries_to_confirm` | `diary.may_confirm` (trước là `_may_confirm`) | `diary.confirm` |
  | Chấm công chờ xác nhận | `sheets_to_confirm` | `labour.may_confirm` (mới, cả `send_back` dùng) | `labour.confirm` |
  | Đề xuất vật tư chờ cấp | `requests_to_issue` | `materials.may_issue` (`readable` + `may`) | `materials.issue`, `stop_request` |
  | Hồ sơ chờ nộp lưu | `files_to_file` (`pm_archive`) | `permissions.manages_everything` | `api.archive.file_records` |

- Danh sách đọc bằng `frappe.get_list(..., user=user)`, tức luật đọc của DocType cho đúng người đó, rồi mới qua hàm kiểm quyền. Mục nào cũng là mục người đó mở được và quyết được.

### API và điều hướng

- `api/home.py`: `home()` và `approvals()`. Logic ở `services/home.py`, dùng lại service của các màn hình khác:
  - mục chờ duyệt (`approvals.waiting`);
  - việc của tôi (`work.my_tasks`, mỗi việc một dòng): quá hạn, hôm nay, 7 ngày tới; bỏ việc đã xong, đã hủy;
  - số cảnh báo đang mở (`alerts.open_count`, mới, thanh bên và trang Cảnh báo cũng dùng);
  - dự án của tôi: `portfolio.summary()` (mới, gọn hơn danh mục dự án: không tính xu hướng, tỉ lệ đúng hạn, cột của lớp). Đếm theo sức khỏe, lấy 5 dự án xấu nhất theo đúng thứ tự của danh mục (`_worst_first`, `_late_and_alerts` dùng chung với `portfolio()`);
  - 40 hoạt động mới nhất qua luật đọc của PM Activity (`timeline.decorate`);
  - nút tạo nhanh theo quyền: Tạo dự án (`project.create`, mở `/pm/du-an?tao=1`), Việc của tôi, Danh mục dự án, Báo cáo, Mẫu biểu mẫu.
- `boot.py`: mục "Chờ tôi duyệt" (`/pm/cho-duyet`, biểu tượng hộp thư) trong nhóm Công việc, badge là tổng số.
- `lib/nav.js` thêm kho `badges` / `setBadge` / `badgeOf`. Trang chủ và trang Chờ tôi duyệt ghi số mới vào đây khi tải, nên thanh bên giảm ngay sau khi duyệt mà không phải tải lại trang.

### Giao diện

- **`pages/ApprovalsPage.vue` (mới, `/cho-duyet`):**
  - tab "Tất cả" và một tab cho mỗi loại, có số đếm; tab đang chọn nằm trên địa chỉ (`?loai=change`);
  - bảng `DataTable`: nội dung kèm ghi chú, loại, dự án, từ lúc; nút "Mở" tới màn hình đang có nút Duyệt; dưới 640 px thành thẻ;
  - không lặp nút duyệt (D23), để quyền chỉ nằm ở một nơi;
  - loại nào nhiều hơn 20 mục thì báo còn bao nhiêu mục cũ hơn.
- **`pages/DashboardHome.vue` (viết lại), giữ tiêu đề "Tổng quan":**
  - lời chào và thứ, ngày; các nút tạo nhanh ở đầu trang;
  - 4 thẻ có liên kết: Việc quá hạn, Đến hạn tuần này, Chờ tôi duyệt, Cảnh báo;
  - khối "Chờ tôi duyệt": 5 mục, lấy lần lượt mục mới nhất của mỗi loại. Nhờ vậy 13 hồ sơ chờ nộp lưu không che mất phát sinh;
  - khối "Việc của tôi 7 ngày tới" (nhãn Trễ N ngày / Hôm nay / ngày hạn), "Dự án của tôi" (sức khỏe, thanh tiến độ so kế hoạch, việc trễ, cảnh báo), "Hoạt động gần đây";
  - người xem mọi dự án thấy tổng Đỏ/Vàng/Xanh; người lưu trữ thấy "Hàng chờ lưu trữ";
  - điện thoại: một cột, thẻ 2×2. Lưới lối tắt cũ đã bỏ.
- **Gộp hoạt động** (`lib/activity.js` `groupRuns`, `components/ActivityRuns.vue`, đều mới):
  - các mục liên tiếp cùng người, cùng loại (trên trang chủ: cùng cả dự án) thành một dòng, ví dụ "Võ Tổ Trưởng · Nộp chấm công Tổ sắt ngày 19/12: 3.0 công … và 12 mục cùng loại". Bấm vào để mở từng mục;
  - bình luận không gộp, vì mỗi bình luận có nội dung riêng;
  - tab Tổng quan dự án hiện 10 dòng, có nút "Xem thêm" và liên kết "Xem tất cả trong Trao đổi". Server trả 60 mục (trước là 20) để có đủ mục mà gộp.

### Lệch so với kế hoạch

- **Thêm loại "Giai đoạn chờ chuyển"** (kế hoạch không nêu), vì đó cũng là một nút duyệt của quản lý dự án.
- **Lưu trữ chỉ có "Chờ nộp lưu"**, vì không có trạng thái "chờ tiếp nhận". Hồ sơ chưa có tài liệu nào thì không liệt kê, vì `locking.request` cũng bỏ qua hồ sơ đó.
- **`forms.waiting_for_me` đổi một chút:** quản trị viên nay thấy cả biểu mẫu chính mình nộp, khớp với `approve()` (quản trị viên được tự duyệt).
- **E2E là kịch bản mới `home_flow.mjs`**, không gộp với thương hiệu như dự định `brand_home.mjs`. Thương hiệu đã có `brand_flow` từ U2, nhóm tab đã có `shell_flow` từ U3. `ui_tour` chụp thêm màn hình Chờ tôi duyệt.

## 12. Kiểm tra U5

- **Python** (site dev):
  - lõi 360 + 21: 9 test mới ở `test_approvals.py`, thêm 1 ở `test_forms.py` (biểu mẫu) và 1 ở `test_alerts.py` (giai đoạn);
  - `pm_construction` 62: 4 test mới (BOQ, nhật ký, chấm công, đề xuất vật tư);
  - `pm_archive` 22: 1 test mới (hồ sơ chờ nộp lưu).
- **Cách test kiểm quy tắc D23:** mỗi loại có một test dùng `helpers.check_listing`. Test dùng 5–7 người với vai trò khác nhau: quản trị viên, quản lý, chỉ huy trưởng, kỹ sư, tổ trưởng, người ngoài dự án, thủ kho hoặc lưu trữ viên. Với từng người, test:
  - hỏi provider xem mục đó có được liệt kê không;
  - chạy thật thao tác Duyệt, Xác nhận, Nộp lưu… với tư cách người đó trong một savepoint, rồi hoàn lại;
  - yêu cầu hai kết quả trùng nhau: liệt kê ⇔ thao tác không bị từ chối.

  `PermissionError`, hoặc `DoesNotExistError` khi endpoint giấu thứ người đó không được đọc, tính là bị từ chối. Ngoài ra còn kiểm:
  - người gửi phát sinh không thấy phát sinh của mình;
  - tài liệu đã duyệt và đề xuất đã dừng biến khỏi hộp;
  - một provider lỗi không làm hỏng hộp;
  - badge của thanh bên bằng tổng số;
  - các mốc quá hạn, hôm nay, 7 ngày tới của trang chủ;
  - người ngoài dự án không thấy hoạt động của dự án.
- **vitest:** 24 file, 350 test. 11 test mới ở `tests/home.test.js`:
  - `groupRuns`;
  - `ActivityRuns`: mở dòng gộp, "Xem thêm";
  - `badgeOf` / `setBadge`;
  - `ApprovalsPage`: tab và số đếm, thứ tự mới nhất trước, "Mở", tab trên địa chỉ, trống;
  - `DashboardHome`: lời chào và thứ, 4 thẻ và liên kết, các khối, phần riêng của lãnh đạo và lưu trữ viên, lỗi và thử lại.

  Test cũ của tab Tổng quan dự án vẫn đạt.
- **E2E:** dựng lại ba demo rồi chạy lần lượt 13 kịch bản, tất cả đạt.

  | Kịch bản | Kết quả |
  |---|---|
  | `ui_tour` | 87/87 (thêm màn hình Chờ tôi duyệt, sáng/tối, máy tính/điện thoại) |
  | `shell_flow` | 30/30 |
  | `brand_flow` | 21/21 |
  | `forms_flow` | 19/19 |
  | `schedule_flow` | 28/28 |
  | `discussion_flow` | 27/27 |
  | `people_flow` | 40/40 |
  | `construction_flow` | 20/20 |
  | `site_flow` | 33/33 |
  | `control_flow` | 37/37 |
  | `pilot_flow` | 23/23 |
  | `archive_flow` | 31/31 |
  | `home_flow` (mới) | 36/36 |

  `home_flow` chạy hết các bước sau:
  1. Kỹ sư gửi một phát sinh.
  2. Quản lý thấy phát sinh đó trên trang chủ và trong Chờ tôi duyệt. Số trên thẻ, trên thanh bên và tổng của trang bằng nhau.
  3. Quản lý bấm "Mở", tới tab Phát sinh và duyệt ở đó. Số giảm một ở cả ba nơi.
  4. Trên điện thoại, kỹ sư thấy 4 thẻ xếp 2×2, việc trễ của mình, hộp Chờ tôi duyệt trống, không cuộn ngang.
  5. Quản trị viên thấy tổng Đỏ/Vàng/Xanh và hàng chờ lưu trữ. Nút "Tạo dự án" mở thẳng form tạo.
  6. Tab Tổng quan của nhà xưởng hiện tối đa 10 dòng, có dòng gộp và mở ra được.
- **Thời gian tính hộp** (site dev, khi đã chạy ấm): cả 11 provider mất 65 ms với quản trị viên, 95 ms với quản lý, nên badge của thanh bên tính ngay trong `get_boot`. Lần gọi đầu của mỗi worker chậm hơn (khoảng 0,6 s) vì phải nạp meta của Task.
- **Ảnh:** chụp trang chủ của quản lý, quản trị viên và kỹ sư; Chờ tôi duyệt ở 1366 px và 390 px, sáng và tối; tab Tổng quan dự án có dòng gộp. Không cuộn ngang, không lỗi console.
- **Kiểm repo:** `check_repo.py` 0 lỗi; ruff (bộ luật của CI) sạch; SPA build không lỗi.
  - Không đổi Dockerfile, `package.json` hay thư viện Python.
  - 11 file mới đều được git theo dõi.
- **Có từ trước, không sửa:** `forms_flow` xóa cả thư mục `out/` lúc bắt đầu, nên khi chạy cả loạt, ảnh của `ui_tour`, `shell_flow`, `brand_flow` bị mất. Muốn xem ảnh của ba kịch bản đó thì chạy riêng.

## 13. U6 — Rà từng màn hình

### Đầu trang (`components/PageHeader.vue` v2)

- Một khuôn cho mọi trang: tiêu đề, dòng phụ dưới tiêu đề, slot `meta` cho nhãn trạng thái ngay sau tiêu đề, thao tác bên phải. Tiêu đề dài tự xuống dòng thay vì đẩy nút ra ngoài.
- Breadcrumb đã nằm ở khung (U3), nên liên kết quay lại (`back`) chỉ dùng khi breadcrumb không chỉ ra trang cha. Hiện chỉ có biểu mẫu đã điền: quay về công việc đã mở nó.
- 24 màn hình dùng chung đầu trang này. Đã chuyển nốt Biểu mẫu đã điền, Mẫu biểu mẫu (một mẫu), Hàng đợi gửi và Hồ sơ lưu trữ (một hồ sơ); trước đó mỗi trang tự viết đầu trang.
- Trang 403 và 404 dùng `EmptyState` làm tiêu đề trang (prop mới `heading`), có nút "Về trang Tổng quan".

### Lúc tải, lúc trống

- **`components/LoadingState.vue`** (mới): thanh xám theo hình nội dung sắp hiện, thay cho chữ "Đang tải…". Có ba dạng: `lines` (khối chữ), `cards` (hàng thẻ số liệu và một khối, cho các tab có thẻ tóm tắt), `form` (nhãn và ô nhập). Trình đọc màn hình nghe "Đang tải…" một lần (`role="status"`). 25 màn hình dùng, gồm các tab lõi, các tab `pm_construction`, `pm_archive`, ngăn kéo hồ sơ và chi tiết công việc. Thanh xám dùng màu viền nên thấy được trên nền trắng.
- **`EmptyState`:** các danh sách con còn viết tay dòng "Chưa có…" (rủi ro, vấn đề, việc trễ, hoạt động, tổ đội, ca máy, lượt đặt máy, kho, biên bản, nhật ký, lịch trên điện thoại) chuyển sang `EmptyState compact`, có biểu tượng và một câu hướng dẫn.

### Hỏi trước khi mất dữ liệu (`lib/confirm.js`, `components/ConfirmHost.vue`, đều mới)

- `confirmAction({title, message, confirmText, danger})` trả Promise true/false. `AppShell` gắn một `ConfirmHost` vẽ câu hỏi bằng `ConfirmDialog`, cùng kiểu với hộp xóa đã có. Màn hình được test riêng (không có host) thì hộp `confirm` của trình duyệt trả lời.
- Năm thao tác trước đây xóa ngay nay hỏi trước: xóa kỳ nghỉ, bán thời gian (Khối lượng công việc), hủy đặt máy và xóa ca máy (Máy), bỏ mục chưa gửi (Hàng đợi gửi), xóa lịch gửi báo cáo.
- Ngăn kéo hồ sơ (`RecordDrawer`) bỏ `window.confirm` khi đóng mà còn thay đổi chưa lưu; nay hỏi "Bỏ thay đổi chưa lưu?" bằng hộp của ứng dụng.

### Nút của ngăn kéo ở thanh đáy (việc còn lại từ U4)

Ba ngăn kéo còn để nút trong thân nay đưa xuống thanh đáy dính: Nhập BOQ ("Nhập bản N"), Tải lên tài liệu, Lịch gửi báo cáo. Form tải tài liệu và form lịch gửi có `id`, nút gửi ở đáy trỏ tới form đó bằng `form="…"`, nên Enter trong ô nhập vẫn gửi. Nút "Nhập bản N" của BOQ chỉ hiện khi đã đọc xong tệp, như trước.

### Màu biểu đồ theo token

- `tokens.css` thêm bộ màu biểu đồ: `chart-actual` = màu thương hiệu, `chart-plan` = xám (#7c8699, tối #8794aa), `chart-critical` = danger, `chart-forecast` = warning, `chart-today` = accent, `chart-group` = chữ phụ, `chart-grid` = viền. Test token kiểm mỗi màu đạt 3:1 trên thẻ ở cả hai giao diện (WCAG 1.4.11), và kế hoạch khác thực tế, khác đường găng.
- **S-curve:** thực tế màu thương hiệu, kế hoạch xám nét đứt; bỏ hai màu viết cứng xanh/cam.
- **Gantt:** thanh là kế hoạch (xám nhạt), phần đã làm tô màu thương hiệu từ trái, đường găng đỏ, việc xong tô kín; baseline xám, dự báo trễ màu chú ý, vạch hôm nay màu điểm nhấn. Bảng màu đọc lại khi đổi giao diện *hoặc* đổi màu thương hiệu (khóa gồm nội dung `<style id="pm-brand">`), trước đây chỉ khi đổi giao diện. Chú giải đổi theo: Kế hoạch, Đã làm, Đường găng, Baseline, Dự báo trễ, Hôm nay.
- **Danh mục dự án:** đường xu hướng nhỏ dùng `chart-actual`.
- **Khối lượng công việc** và ma trận rủi ro đã theo `lib/tone.js` (quá tải đỏ, bận vàng, vừa sức xanh) nên giữ nguyên. Cột của Hiệu suất giữ xanh/đỏ vì đó là đúng hạn/trễ, không phải thực tế/kế hoạch.
- Trang mẫu giao diện thêm mục "Biểu đồ" (các màu và một S-curve mẫu) để xem màu biểu đồ ở mỗi giao diện và mỗi màu thương hiệu.

### Rà bằng ảnh

Chụp trước và sau ở 1366 px, 390 px, sáng và tối: 22 tab của dự án nhà xưởng (14 tab lõi, 7 tab `pm_construction`, 1 tab `pm_archive`), 20 trang lõi, 2 trang `pm_archive` (danh sách, một hồ sơ), cùng 13 màn hình của `ui_tour`. Gantt, tab Tổng quan và trang mẫu chụp thêm với màu mặc định (xanh dương) và màu của công ty mẫu (xanh ngọc), ở cả hai giao diện. Không màn hình nào cuộn ngang hay có lỗi console. Các chỗ sửa sau khi xem ảnh:
- Dòng của Sổ rủi ro, Vấn đề và Phát sinh trên điện thoại bị ép còn một chữ mỗi dòng vì nhãn và nút chiếm hết chỗ: phần nội dung nay rộng tối thiểu 12rem, nhãn và nút xuống dòng dưới.
- Tiêu đề khối "Máy đang ở dự án", "Các bản ngân sách", "Sổ rủi ro"… bị bóp khi nút bên cạnh dài: tiêu đề rộng tối thiểu 10rem.
- Thanh công cụ của Công việc, Baseline và Thành viên xếp lại theo một quy tắc: nút chính ở cuối bên phải, "Tải lại" bên trái.
- Mẫu biểu mẫu và Hồ sơ lưu trữ bỏ liên kết quay lại vì breadcrumb đã có.

### Lỗi có từ trước, sửa trong U6

- `ReportPage.vue` dùng `EmptyState` mà không import (Vue cảnh báo "Failed to resolve component"), nên báo cáo không có dòng nào hiện ô trống.

### Lệch so với kế hoạch

- **Toast và thanh lọc** đã thống nhất từ U4 (`ToastHost`, `ListToolbar`), U6 không phải sửa thêm.
- **Bản in và Excel** không có biểu đồ nên không đổi màu.

## 14. Kiểm tra U6

- **vitest:** 25 file, 376 test. File mới `tests/screens.test.js` (12 test):
  - `PageHeader` v2: tiêu đề, dòng phụ, nhãn, thao tác; liên kết quay lại chỉ khi có `back`;
  - `EmptyState` làm tiêu đề trang; `LoadingState` ở ba dạng, có `role="status"`;
  - `confirmAction`: hỏi bằng hộp của ứng dụng, trả đúng câu trả lời, host gỡ đi thì trả "không", không có host thì dùng `confirm` của trình duyệt;
  - `RecordDrawer` đóng khi còn thay đổi chưa lưu: hỏi bằng hộp, không gọi `window.confirm`;
  - nút gửi ở thanh đáy trỏ đúng form (Lịch gửi báo cáo, Tải lên tài liệu);
  - S-curve, Gantt, chú giải và đường xu hướng dùng token biểu đồ; bảng màu Gantt đọc lại khi màu thương hiệu đổi.

  Test token thêm 14 test cho màu biểu đồ (3:1 trên thẻ, sáng và tối; kế hoạch khác thực tế và đường găng). Test hủy đặt máy (`site.layer.test.js`) nay trả lời câu hỏi: "không" thì không hủy, "có" thì hủy.
- **Python:** lõi 360 + 21, `pm_construction` 62, `pm_archive` 22, đều đạt. U6 không đổi server.
- **ruff, `check_repo.py`:** sạch.
- **E2E:** dựng lại ba demo rồi chạy 13 kịch bản, tất cả đạt: `ui_tour` 87/87, `shell_flow` 30, `brand_flow` 21, `forms_flow` 19, `schedule_flow` 28, `discussion_flow` 27, `people_flow` 40, `construction_flow` 20, `site_flow` 33, `control_flow` 37, `pilot_flow` 23, `archive_flow` 31, `home_flow` 36.
- **Ảnh:** như mục 13. Màu thương hiệu của site dev được đặt về mặc định để chụp, rồi trả lại màu của công ty mẫu.

## 15. U7 — Tiếp cận, hiệu năng, tài liệu

### Kiểm tra tiếp cận bằng axe (`scripts/e2e/ui/audit.mjs`, mới)

- Chạy axe-core 4.14.1 (thêm vào `scripts/e2e/ui/package.json`, giấy phép MPL-2.0, chỉ dùng để kiểm thử) với các quy tắc WCAG 2.1 mức A và AA trên 46 màn hình:
  - 10 trang chung: trang chủ, việc của tôi, chờ duyệt, cảnh báo, danh mục dự án, khối lượng, hiệu suất, báo cáo và một báo cáo, dự án;
  - 22 tab của dự án nhà xưởng;
  - chi tiết công việc, mẫu biểu mẫu, hàng đợi gửi, một danh mục, 5 trang quản trị, lưu trữ và một hồ sơ, trang mẫu giao diện, trang 404.
- Mỗi màn hình chạy ở 5 tổ hợp: sáng và tối trên máy tính 1366 px; sáng và tối trên điện thoại 390 px; máy tính phóng to 200 % (683 px, chỉ kiểm bố cục).
- **Không đạt khi:**
  - axe báo lỗi mức nghiêm trọng (serious) hoặc nguy hiểm (critical);
  - màn hình cuộn ngang ở điện thoại hoặc khi phóng to 200 %;
  - bấm Tab mà không thấy viền ở ô đang chọn (8 điểm dừng đầu của mỗi màn hình);
  - trang có lỗi console.

  Lỗi mức vừa và nhẹ được liệt kê, không làm kịch bản đỏ.
- Báo cáo ở `out/audit/report.json`, ảnh ở `out/audit/<tổ hợp>/`. Chạy một phần bằng `SCREENS=gantt,rui-ro` hoặc `COMBOS=dark-phone`.

### Các lỗi axe tìm ra và cách sửa

| Quy tắc axe | Ở đâu | Sửa |
|---|---|---|
| `label-content-name-mismatch` (tên đọc khác chữ hiện) | Ô tìm trên thanh trên, nút tài khoản (mọi màn hình); ô của Khối lượng công việc | Ô tìm bỏ `aria-label`, dùng chữ hiện và `aria-keyshortcuts="Control+K"`. Nút tài khoản bỏ `aria-label`, tên lấy từ chữ "Tài khoản:" ẩn và tên người; chữ viết tắt trong ảnh đại diện ẩn với trình đọc. Ô khối lượng đọc "Tên, tuần …: mức, 33% 5/6 ngày công" từ chữ ẩn và chữ hiện |
| `color-contrast` | Dòng "5/6" mờ trong ô khối lượng (3,47:1); ngày ngoài tháng ở tab Lịch (2,17:1) | Bỏ `opacity` làm mờ chữ; ngày ngoài tháng phân biệt bằng nền xám thay cho làm mờ cả ô |
| `button-name` (nút không có tên) | Nút tìm trong tab Trao đổi; nút Chụp ảnh, Chọn ảnh, Vị trí của khung viết trên điện thoại | Thêm tên; chữ của nút ẩn bằng `sr-only` trên điện thoại thay cho `hidden` |
| `aria-progressbar-name` | Thanh tiến độ ở chi tiết công việc | Thêm `aria-label="Tiến độ"` |
| `scrollable-region-focusable` (vùng cuộn không tới được bằng phím) | Các cột Kanban; bảng rộng trên điện thoại (Ai làm gì, Phân quyền, Hiệu suất, trang mẫu) | Directive mới `v-scroll-region` (`lib/scrollRegion.js`): hộp nào đang cuộn thật thì nhận Tab và có tên ("Bảng, cuộn để xem thêm" hoặc tên riêng); vừa khung thì bỏ, nên không thêm điểm dừng thừa trên màn rộng. Gắn cho 19 hộp: `DataTable`, bảng nhập, Baseline, Ai làm gì, Phân quyền, Khối lượng, Hiệu suất, Rủi ro và Vấn đề, Kanban, BOQ, Nghiệm thu, Lưu trữ, nhật ký hệ thống |

Viền khi chọn bằng phím Tab đã đạt ngay lần chạy đầu ở mọi màn hình (token `--pm-focus` từ U1).

### Độ tương phản dưới màu của công ty (`tests/tokens.test.js`)

Thêm 20 test: với 10 màu mẫu (xanh mặc định, xanh ngọc của công ty mẫu, vàng, đỏ, tím, gần trắng, gần đen, xanh lá, xanh trời, hồng), ở cả hai giao diện, đặt `palette()` lên token rồi kiểm lại mọi cặp chữ/nền (4,5:1), viền chọn (3:1 trên nền thẻ và nền trang) và màu "đã làm" của biểu đồ (3:1 trên thẻ). Đạt hết, vì `palette()` tự làm đậm hoặc làm sáng màu công ty.

Giới hạn: công ty chọn màu đỏ thì "đã làm" trên Gantt gần màu đường găng. Thanh găng vẫn có viền đỏ riêng, và có bộ lọc "Chỉ đường găng".

### Tải lười và ngân sách kích thước

- `router.js`: 11 trang ít dùng tải khi mở lần đầu (quản trị, báo cáo, mẫu biểu mẫu, hiệu suất, khối lượng, danh mục dự án), thêm vào trang mẫu giao diện đã tải lười từ U1. Màn hình dùng ở công trường giữ trong tệp chính để mở được khi mất mạng, vì service worker chỉ giữ tệp đã từng tải.
- `chunkFailed()`: tải một trang lười thất bại thì, khi mất mạng, báo "Màn hình này cần mạng để mở lần đầu"; khi có mạng (bản build mới đã thay tệp cũ), tải lại trang đó một lần.
- JS chính từ 809 KB (241 KB gzip) xuống 702 KB (212 KB gzip).
- `scripts/ci/check_bundle.py` (mới) kiểm ngân sách, chạy trong CI ngay sau `npm run build`: JS chính 780 KB / 235 KB gzip, CSS 60 KB, font 80 KB, mỗi trang lười 60 KB. Số đo và ngân sách ghi ở `docs/HIEU_NANG.md`.

### Tài liệu

- **README:** trạng thái M0–M13, ảnh mới ở `docs/images/` (WebP, 30–64 KB mỗi ảnh): trang chủ của quản lý dự án, tab Rủi ro ở giao diện tối, Tổng quan dự án, Gantt, hai ảnh điện thoại.
- **HUONG_DAN_SU_DUNG:** trang chủ mới, thanh bên (Chờ tôi duyệt, dự án ghim, thu gọn), thanh trên, menu tài khoản, nhóm tab dự án; mục Chờ tôi duyệt ở "Hằng ngày"; Nhận diện thương hiệu và Đầu trang in ở "Quản trị".
- **HUONG_DAN_THI_DIEM:** bước 1 mới khi đưa công trình thật vào: đặt nhận diện và kiểu đầu trang in.
- **KICH_BAN_DEMO:** phần mở đầu tả trang chủ mới, thương hiệu, nhóm tab, ghim; chỉ huy trưởng duyệt biểu mẫu từ Chờ tôi duyệt; quản trị thử đổi màu, đầu trang in.
- **DANH_SACH_CHUC_NANG:** phân hệ 1 thêm trang chủ theo vai trò, Chờ tôi duyệt, nhóm tab, sáng/tối, thương hiệu, WCAG 2.1 AA; phân hệ 18 thêm nhận diện và đầu trang in.
- **DEPLOYMENT:** bước 1 sau khi triển khai: nhận diện của công ty.
- **DEV_WORKFLOW:** `audit.mjs`. **HIEU_NANG:** mục M13.

### Lệch so với kế hoạch

- **Dùng `axe-core` trực tiếp** (nạp `axe.min.js` vào trang) thay cho `@axe-core/playwright`: bộ kịch bản chỉ có `playwright-core`, gói bọc kia không cần thêm.
- **Phóng to 200 %** được kiểm bằng khung 683 px (1366 px chia 2), chỉ kiểm bố cục và cuộn ngang; axe đã chạy ở 1366 px và 390 px.
- **Kiểm chế độ offline:** không chạy lại thử riêng; màn hình công trường vẫn trong tệp chính, các kịch bản có bước mất mạng (`discussion_flow`, `construction_flow`, `site_flow`) đều đạt.

## 16. Kiểm tra U7

- **Audit axe** (`audit.mjs`, dữ liệu demo vừa dựng lại, sau 13 kịch bản): 371 kiểm tra đạt, 0 không đạt. `report.json` rỗng: không còn phát hiện nào của axe, kể cả mức vừa và nhẹ, trên 46 màn hình × 4 tổ hợp. Không màn hình nào cuộn ngang ở 390 px và ở 200 %. Viền Tab thấy được ở mọi màn hình máy tính. Lần chạy đầu (chỉ sáng, máy tính) có 45 màn hình không đạt, lần hai 100 kiểm tra không đạt trên 5 tổ hợp. Lần ba còn trang Khối lượng cuộn ngang trên điện thoại: chữ ẩn mới thêm (`sr-only`, định vị tuyệt đối) thoát khỏi hộp cuộn không có `position: relative`; đã sửa.
- **vitest:** 26 file, 403 test.
  - File mới `tests/access.test.js` (7 test): trang tải lười và trang giữ trong tệp chính; `chunkFailed` khi mất mạng, khi có bản build mới (tải lại một lần, không lặp), với lỗi khác; `v-scroll-region` bật khi hộp cuộn, tắt khi vừa, giữ tên sẵn có, nhận tên riêng.
  - `tests/tokens.test.js` thêm 20 test với 10 màu công ty mẫu.
- **Python:** lõi 360 + 21, `pm_construction` 62, `pm_archive` 22, đều đạt. U7 không đổi server.
- **ruff, `check_repo.py`, `check_bundle.py`:** sạch; JS chính 702 KB / 212 KB gzip trong ngân sách 780 / 235 KB.
- **E2E:** dựng lại ba demo rồi chạy 13 kịch bản, tất cả đạt: `ui_tour` 87/87, `shell_flow` 30, `brand_flow` 21, `forms_flow` 19, `schedule_flow` 28, `discussion_flow` 27, `people_flow` 40, `construction_flow` 20, `site_flow` 33, `control_flow` 37, `pilot_flow` 23, `archive_flow` 31, `home_flow` 36. Nút tài khoản vẫn được tìm thấy theo tên "Tài khoản: …" (`shell_flow`, `pilot_flow`).
- **Ảnh README** chụp với tài khoản quản lý dự án mẫu, để không lẫn các dự án "E2E …" do kịch bản để lại.
