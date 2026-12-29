# Kịch bản demo toàn bộ chức năng

Kịch bản này đi qua đủ 19 phân hệ của [danh sách tính năng](DANH_SACH_CHUC_NANG.md), trên dữ liệu mẫu, theo vai người dùng.
- Đủ cả 8 phần mất khoảng 3,5 giờ. Mỗi phần chạy riêng được; bản rút gọn 60 phút ở [mục 10](#10-bản-rút-gọn-60-phút).
- Kịch bản ngắn cho buổi thí điểm (khoảng 50 phút) nằm ở [HUONG_DAN_THI_DIEM.md](HUONG_DAN_THI_DIEM.md).
- Mỗi bước ghi: **ai** đăng nhập, **ở đâu**, **làm gì**, và **chỉ cho người xem điều gì**.

## 0. Chuẩn bị (trước buổi demo, khoảng 30 phút)

### 0.1. Dựng hệ thống và dữ liệu mẫu

1. Dựng hệ thống theo [README](../README.md#chạy-thử-trên-máy) (`scripts/bootstrap.ps1` hoặc `scripts/bootstrap.sh`).
2. Dựng dữ liệu mẫu, **đúng thứ tự** lõi → thi công → lưu trữ (trong thư mục `docker/`):

```bash
docker compose exec backend bench --site pm.localhost execute project_manager.project_manager.setup.demo.up
```

```bash
docker compose exec backend bench --site pm.localhost execute pm_construction.pm_construction.setup.demo.up
```

```bash
docker compose exec backend bench --site pm.localhost execute pm_archive.pm_archive.setup.demo.up
```

Ngày tháng của dữ liệu mẫu tính lùi từ hôm nay, nên dựng lúc nào cũng ra cùng tình huống. Một số bước làm thay đổi dữ liệu (duyệt biên bản, nộp lưu, đóng dự án); dựng lại sau buổi demo theo [mục 9](#9-sau-buổi-demo-dựng-lại-dữ-liệu-mẫu).

### 0.2. Dữ liệu mẫu có gì

| Dự án | Dùng cho | Tình huống có sẵn |
|---|---|---|
| **Mẫu: Nhà phố 3 tầng** (DEMO-MAU) | Tạo dự án từ mẫu | Cây công việc 4 giai đoạn, có phụ thuộc |
| **Nhà phố anh Minh – Quận 7** (DEMO-NP01) | Lõi quản lý dự án | Khởi công 40 ngày trước. Việc 2.4 Cốp pha móng trễ, đã ghi lý do; việc 2.5 Đổ bê tông móng trễ, chưa ghi lý do, bắt buộc biểu mẫu "Kiểm tra trước khi đổ bê tông". Biểu mẫu đã duyệt ở 2.1, chờ duyệt ở 2.3. Baseline "Kế hoạch được duyệt", sau đó việc 3.1.2 bị dời vì "Chờ thép về". Trao đổi có @nhắc tên, ảnh cốt thép móng, bản vẽ KT-01 hai phiên bản. Ngân sách đã duyệt, 3 rủi ro đang mở, 1 vấn đề quá hạn, 1 phát sinh đã duyệt và 1 phát sinh chờ duyệt, báo cáo gửi theo lịch sáng thứ Hai. Kỹ sư Phạm Giám Sát nghỉ phép 3 ngày tuần sau |
| **Nhà xưởng Tân Uyên – Bình Dương** (DEMO-XD01) | Lớp thi công | Dựng từ BOQ mẫu; nhật ký 3 tuần, thiếu nhật ký hôm qua. PHẦN MÓNG (chuyển tự động): 4/5 công tác đã nghiệm thu, biên bản thứ 5 chờ chỉ huy trưởng duyệt. PHẦN THÂN (cần duyệt): bê tông cột trễ 3 ngày, cảnh báo đã leo thang. Kho công trường, xi măng móng vượt định mức, máy đào (tài sản, sắp đến hạn bảo dưỡng), cần trục thuê bị hai dự án đặt trùng ngày, hai tổ đội có chấm công, chi phí thực tế |
| **Nhà kho vật tư (đã bàn giao)** (DEMO-LT01) | Lớp lưu trữ | Dự án đã đóng; các hồ sơ đang chờ nộp lưu; hồ sơ hợp đồng đã nộp lưu (khóa, có SHA-256), bản giấy ở Kho A › Giá 1 › Hộp 1 |

### 0.3. Tài khoản

| Tài khoản | Người | Vai trò |
|---|---|---|
| `Administrator` | Quản trị | Quản trị; trong kịch bản đóng vai **giám đốc** (xem mọi dự án). Mật khẩu là `ADMIN_PASSWORD` trong `docker/.env` |
| `demo.quanly@pm.localhost` | Trần Quản Lý | Quản lý dự án (cả ba dự án) |
| `demo.chihuy@pm.localhost` | Lê Chỉ Huy | Chỉ huy trưởng |
| `demo.kysu1@pm.localhost` | Nguyễn Kỹ Sư | Kỹ sư |
| `demo.kysu2@pm.localhost` | Phạm Giám Sát | Kỹ sư |
| `demo.totruong@pm.localhost` | Võ Tổ Trưởng | Tổ trưởng |
| `demo.thukho@pm.localhost` | Đỗ Thủ Kho | Thủ kho (nhà xưởng) |
| `demo.luutru@pm.localhost` | Đỗ Lưu Trữ | Nhóm quyền **Lưu trữ** (văn thư lưu trữ), không là thành viên dự án nào |

Tài khoản mẫu chưa có mật khẩu. Với mỗi tài khoản:
1. Quản trị vào **Quản trị → Người dùng**, chọn người, bấm **"Gửi liên kết đặt mật khẩu"**: hệ thống trả về liên kết ngay trên màn hình;
2. mở liên kết trong một cửa sổ ẩn danh rồi đặt mật khẩu.

### 0.4. Thiết bị

- **Máy tính:** ba cửa sổ trình duyệt đăng nhập ba người khác nhau cùng lúc (cửa sổ thường, cửa sổ ẩn danh, và một trình duyệt khác), xếp cạnh nhau để thấy cập nhật thời gian thực.
- **Điện thoại:** dùng chế độ thiết bị của trình duyệt (F12 → biểu tượng điện thoại, 390 px), hoặc điện thoại thật.
  - Chạy khi mất mạng và cài lên màn hình chính chỉ hoạt động khi trang mở bằng `localhost` hoặc HTTPS.
  - Điện thoại thật mở `http://<IP máy>:8890` thì xem được nhưng **không demo được offline**. Khi đó demo offline trên máy tính: F12 → Network → **Offline**.
- **Tệp chuẩn bị sẵn:**
  - một ảnh chụp (bất kỳ);
  - một tệp PDF giả làm bản scan biên bản ký tay;
  - tệp BOQ mẫu và tệp Excel cây công việc mẫu (tải ngay trong ứng dụng ở bước 4.1 và 2.3).
- **Email (không bắt buộc):** muốn thấy email thật thì tạo Email Account gửi đi trong ERPNext Desk (`/app`). Không có thì mọi thông báo vẫn hiện trong ứng dụng.

## 1. Mở đầu: giao diện và bức tranh toàn công ty (15 phút)

**Ai:** `Administrator`, đóng vai giám đốc. **Phân hệ:** 1, 9.

1. **Đăng nhập** ở `http://localhost:8890/pm`.
   - Trang **Tổng quan**: lời chào và ngày; 4 thẻ Việc quá hạn, Đến hạn tuần này, Chờ tôi duyệt, Cảnh báo; khối Chờ tôi duyệt, Việc của tôi 7 ngày tới, Dự án của tôi, Hoạt động gần đây (các hoạt động liền nhau cùng người, cùng loại được gộp thành một dòng). Giám đốc thấy thêm tổng Đỏ, Vàng, Xanh và hàng chờ lưu trữ.
   - **Thanh bên** chia nhóm Tổng quan, Công việc, Danh mục, Quản trị. Chỉ ra: mỗi người chỉ thấy mục mình có quyền (sẽ so sánh ở phần sau khi đăng nhập bằng kỹ sư); số bên cạnh "Chờ tôi duyệt" và "Cảnh báo"; nút Thu gọn ở chân thanh bên.
   - **Nhận diện của công ty:** logo (hoặc chữ viết tắt) và màu của "Công ty Xây dựng Mẫu" trên thanh bên, nút, biểu tượng ứng dụng; menu tài khoản đổi giao diện sáng, tối và hiển thị gọn, thoáng.
2. **Ô "Tìm hoặc đi tới…" (Ctrl K):** gõ "xưởng" để nhảy thẳng tới nhà xưởng; gõ "báo cáo" để mở màn Báo cáo.
   - Trên trang nhà xưởng: các tab xếp theo nhóm (Kế hoạch, Hiện trường, Kiểm soát…); bấm biểu tượng **Ghim** để dự án hiện trong mục "Dự án ghim" của thanh bên; đường dẫn trên thanh trên đưa về Dự án.
3. **Danh mục dự án** (Tổng quan → Danh mục dự án):
   - mỗi dự án một dòng; dự án cần chú ý nhất đứng đầu;
   - các cột sức khỏe (Xanh, Vàng, Đỏ, kèm lý do), tiến độ so với kế hoạch, SPI, dự báo ngày xong, giai đoạn, cảnh báo đang mở, việc quá hạn;
   - các cột tỷ lệ đúng hạn 4 tuần, số người quá tải (bấm để mở khối lượng công việc), xu hướng tiến độ 8 tuần;
   - cột của lớp thi công: chi phí so với giá trị làm được, số công tác vượt định mức;
   - bấm ô **"Sức khỏe Đỏ"** để lọc.
4. **Chuông thông báo** và menu tài khoản: thông báo, **Tùy chọn thông báo**, **Đổi mật khẩu** (chỉ mở cho xem, không đổi).

## 2. Lập kế hoạch dự án (30 phút)

**Ai:** `demo.quanly`. **Phân hệ:** 2, 3, 4, 16.

> Bước 2.1 tạo một dự án mới. Lệnh `demo.down` **không** xóa dự án này; nên demo trên site dùng để thử, không phải site thật.

1. **Tạo dự án từ mẫu** (Công việc → Dự án → **Tạo dự án**):
   - tên "Nhà phố khách hàng demo", mã `DEMO-KH01`, chọn **Từ dự án mẫu** → "Mẫu: Nhà phố 3 tầng", ngày bắt đầu hôm nay;
   - chỉ ra: cây công việc 4 giai đoạn và các phụ thuộc được chép sẵn, ngày dời theo ngày bắt đầu mới.
2. **Tab Thành viên:** thêm Lê Chỉ Huy (Chỉ huy trưởng), Phạm Giám Sát (Kỹ sư), Võ Tổ Trưởng (Tổ trưởng).
   - Chỉ ra: một người có vai trò khác nhau ở các dự án khác nhau; thành viên có thể có ngày hiệu lực.
3. **Tab Công việc (WBS):**
   - thêm một hạng mục và một công việc, sửa tên, **kéo thả** đổi chỗ (cả nhánh con đi theo), hủy một việc;
   - giao việc: **một người chịu trách nhiệm chính** (Phạm Giám Sát), người thực hiện (Võ Tổ Trưởng), người duyệt (Lê Chỉ Huy). Giao người chịu trách nhiệm chính cho người khác: người cũ bị thu hồi kèm ghi chú "Chuyển giao cho …", nên luôn chỉ có đúng một người; giao lại cho Phạm Giám Sát;
   - **Nhập từ Excel:** tải tệp mẫu, điền vài dòng có một dòng sai, chạy thử: hệ thống báo đủ mọi lỗi trước khi ghi.
4. **Tab Gantt** của **nhà phố DEMO-NP01:**
   - đường găng được tô; việc ngắn chạy song song có dự trữ;
   - kéo thanh của một việc găng: hệ thống **xem trước** những việc bị đẩy theo và ngày kết thúc mới, rồi hỏi lý do. Bấm **hủy** để chỉ ra là chưa có gì thay đổi;
   - kéo từ chấm tròn ở đầu thanh sang việc khác để **nối phụ thuộc** (FS, SS, FF, SF, có độ trễ); nối thành vòng tròn thì bị từ chối;
   - bấm vào một thanh để mở chi tiết công việc.
5. **Tab Baseline:**
   - so sánh với baseline "Kế hoạch được duyệt": việc trễ nhất đứng đầu; 3.1.2 Dầm sàn tầng 1 trễ vì "Chờ thép về";
   - chụp một baseline mới để chỉ ra baseline có nhiều phiên bản.
6. **Tab Lịch, Kanban, Ai làm gì:** cùng dữ liệu nhìn theo ngày, theo trạng thái và theo người; ai đang chậm ở khâu nào.
7. **Tab Tổng quan:**
   - sức khỏe và lý do;
   - tiến độ so với kế hoạch, **đường cong S** kế hoạch và thực tế, số ngày chênh, dự báo ngày hoàn thành;
   - ô giai đoạn; cảnh báo; rủi ro, vấn đề, phát sinh.
8. **MS Project:**
   - ở nhà phố, tab Công việc → **Xuất MS Project**: tệp XML mở được bằng MS Project;
   - **Nhập MS Project** đọc tệp XML (cây, ngày, mốc, phụ thuộc, người phụ trách), có bước xem trước trước khi bấm "Nhập … công việc".

## 3. Một ngày của đội dự án (30 phút)

**Ai:** `demo.kysu1`, `demo.kysu2`, `demo.totruong`, `demo.chihuy`, `demo.quanly`; dự án nhà phố. **Phân hệ:** 1, 3, 5, 6.

1. **Phạm Giám Sát, Việc của tôi:**
   - việc vừa được giao ở bước 2.3 đang **Chờ nhận**: bấm **Từ chối**, ghi lý do. Quản lý dự án nhận thông báo; lịch sử giao việc giữ lại lần từ chối;
   - nhận một việc khác của nhà phố đang chờ nhận.
2. **Võ Tổ Trưởng, Việc của tôi:**
   - chỉ thấy việc giao cho mình hoặc cho tổ mình, không thấy cả cây công việc;
   - so sánh thanh bên với quản trị: không có Quản trị, Danh mục.
3. **Nguyễn Kỹ Sư, việc 2.5 Đổ bê tông móng:**
   - **báo tiến độ** (kéo thanh %, ghi chú, số công): việc đã trễ nên bắt buộc chọn **lý do chậm** và **khâu gây chậm**;
   - thử đóng việc: bị chặn vì cần biểu mẫu "Kiểm tra trước khi đổ bê tông" đã duyệt;
   - bấm **Điền**: điền danh mục kiểm tra, chụp ảnh (ảnh tự thu nhỏ), **ký tay** trên màn hình, bấm **Nộp**. Bỏ trống mục bắt buộc thì không nộp được. Bản nháp tự lưu.
4. **Lê Chỉ Huy, duyệt biểu mẫu:**
   - mở **Chờ tôi duyệt** (thanh bên, hoặc thẻ trên trang Tổng quan): biểu mẫu vừa nộp nằm ở loại Biểu mẫu; bấm **Mở**;
   - bấm **Duyệt** (hoặc Trả lại kèm lý do); làm tương tự với biểu mẫu đang chờ ở việc 2.3. Quay lại Chờ tôi duyệt: số đếm đã giảm;
   - **Tải PDF**: bản đã duyệt được giữ dạng PDF, tải lại vẫn cùng nội dung; **Xuất Excel**;
   - quay lại kỹ sư: việc 2.5 giờ đóng được.
5. **Trao đổi** (để cửa sổ chỉ huy trưởng và kỹ sư cạnh nhau):
   - kỹ sư bình luận ở việc 2.4 kèm **@Lê Chỉ Huy** và một ảnh;
   - trao đổi hiện ngay trên màn chỉ huy trưởng đang mở (**thời gian thực**); chuông của chỉ huy trưởng báo được nhắc tên;
   - bấm **Theo dõi** một việc: từ đó có trao đổi mới thì được báo;
   - tab **Trao đổi** của dự án: trao đổi chung và trao đổi của từng việc trên một dòng thời gian, kèm tiến độ và thay đổi;
   - ô **tìm kiếm**: gõ "ván khuôn", chữ tìm được tô đậm; chỉ ra kết quả chỉ gồm những gì người tìm được xem;
   - tường ảnh: mở ảnh lớn, xem thời điểm và vị trí chụp.
6. **Tài liệu** (tab Tài liệu):
   - bản vẽ "KT-01 mặt bằng tầng 1" có hai phiên bản; bản 2 "Dời cửa sổ trục B" chờ duyệt;
   - quản lý dự án **duyệt** bản 2; xem trước, tải về đúng tệp của bản mới;
   - tải lên một tài liệu mới vào nhóm "Biên bản".
7. **Làm việc khi mất mạng** (kỹ sư, chế độ điện thoại 390 px):
   - F12 → Network → **Offline**;
   - viết một trao đổi kèm ảnh và báo tiến độ một việc: hiện ngay, ghi "chờ mạng"; thanh trên báo số mục chờ gửi;
   - mở màn **Hàng đợi gửi**; tải lại trang khi vẫn mất mạng: ứng dụng vẫn mở, mục chờ vẫn còn;
   - bật mạng lại: tự gửi, hàng đợi trống, máy chủ có đúng một trao đổi và một ảnh (không trùng);
   - chỉ ra: giao diện không cuộn ngang ở 390 px; "Thêm vào màn hình chính" để cài như ứng dụng.

## 4. Công trường thi công (35 phút)

**Ai:** `demo.quanly`, `demo.kysu1`, `demo.chihuy`, `demo.thukho`, `demo.totruong`; dự án nhà xưởng. **Phân hệ:** 7, 11, 12, 15, 16.

1. **BOQ:**
   - tab BOQ của nhà xưởng: hạng mục, công tác, khối lượng thiết kế, đơn giá, giá trị dự toán, khối lượng đã làm, đã nghiệm thu, phần giá trị đã thi công;
   - nhập thử trên một dự án trống mới (Tạo dự án → Không dùng mẫu): tab BOQ → **tải tệp BOQ mẫu** → nhập → xem trước 5 hạng mục, 12 công tác → giữ bản nháp → **duyệt**;
   - chỉ ra: cây công việc sinh từ BOQ; tiến độ dự án đổi sang tính **theo giá trị dự toán**.
2. **Nhật ký thi công** (kỹ sư, nhà xưởng):
   - tab Nhật ký: nhật ký 3 tuần, **thiếu hôm qua** (đang có cảnh báo "Thiếu nhật ký thi công");
   - lập nhật ký hôm qua: thời tiết, nhân lực, khối lượng từng công tác, ảnh, vướng mắc, rồi nộp. Có thể làm khi mất mạng như bước 3.7;
   - chỉ huy trưởng **xác nhận**: khối lượng cộng vào công tác, tiến độ và giá trị đã thi công đổi theo.
3. **Nghiệm thu và chuyển giai đoạn** (chỉ huy trưởng):
   - tab Tổng quan: ô giai đoạn ghi "Giai đoạn 1/3: PHẦN MÓNG", chuyển tự động, còn 1 công tác chưa nghiệm thu đủ;
   - tab **Nghiệm thu**: biên bản "đã nộp" của Bê tông móng → **Duyệt**;
   - PHẦN MÓNG chuyển ngay sang PHẦN THÂN (chế độ **Cần duyệt**); Hoạt động gần đây ghi việc chuyển; quản lý dự án được báo;
   - chỉ ra: lập biên bản nghiệm thu mới từ một công tác đang chờ nghiệm thu, theo gói biên bản mẫu.
4. **Vật tư:**
   - thủ kho, tab Vật tư: kho công trường "Kho DEMO-XD01", tồn kho, phiếu nhập, phiếu cấp phát;
   - bảng **định mức so với thực tế**: xi măng của bê tông móng **đỏ** và có cảnh báo "Vượt định mức vật tư"; nhãn vàng **"Cấp trước khối lượng"**;
   - kỹ sư, **Đề xuất vật tư** theo công tác (làm được khi mất mạng);
   - thủ kho, mục "Đề xuất chờ cấp phát" → **Cấp phát**: số đã dùng và chênh lệch đổi ngay; xin nhiều hơn tồn kho thì báo "Không đủ tồn kho";
   - kể thêm: nhập kho, trả lại, hao hụt, điều chuyển giữa các kho.
5. **Máy** (tab Máy):
   - máy đào (tài sản ERPNext, sắp đến hạn bảo dưỡng, có cảnh báo), máy trộn, cần trục thuê;
   - kỹ sư ghi **ca máy** và nhiên liệu, so với định mức lít/ca;
   - **Lịch đặt máy**: cần trục bị nhà phố đặt cùng ngày nên hiện "Trùng lịch"; kể thêm đưa máy vào và trả máy.
6. **Chấm công** (tab Chấm công):
   - tổ trưởng chấm công tổ mình theo ngày, mỗi người một công tác;
   - chỉ huy trưởng **xác nhận** hoặc trả lại.
7. **Chi phí** (tab Chi phí, quản lý dự án):
   - mỗi hạng mục, công tác có giá trị dự toán, giá trị đã thi công, chi phí vật tư, máy, nhân công, tổng thực tế, chênh lệch;
   - đăng nhập kỹ sư hoặc tổ trưởng: không có tab Chi phí.

## 5. Cảnh báo và điều hành (15 phút)

**Ai:** `demo.chihuy` trên điện thoại; `Administrator`. **Phân hệ:** 7, 18.

1. **Trang Cảnh báo** (chỉ huy trưởng, chế độ điện thoại):
   - nhóm theo dự án; cảnh báo của nhà xưởng gồm quá hạn bê tông cột (nhãn **"Leo thang bậc 1"**), nguy cơ trễ cốt thép cột, sắp đến hạn;
   - bấm **"Đã biết, đang xử lý"** trên một cảnh báo: thôi leo thang;
   - chỉ ra: cảnh báo tự kết thúc khi điều kiện không còn (thiếu nhật ký đã hết sau bước 4.2).
2. **Tùy chọn thông báo** (menu tài khoản): kênh nhận (ứng dụng, email), giờ yên lặng, tóm tắt ngày và tuần, tắt từng loại cảnh báo.
3. **Quy tắc cảnh báo** (quản trị: Quản trị → Quy tắc cảnh báo):
   - mở "Quá hạn": báo người chịu trách nhiệm chính và người thực hiện; sau 2 ngày báo chỉ huy trưởng, sau 5 ngày báo quản lý dự án;
   - sửa số ngày, người nhận, bật, tắt; quy tắc có sẵn không xóa được;
   - liệt kê các loại: của lõi (sắp đến hạn, quá hạn, nguy cơ trễ, chậm trên đường găng, sức khỏe xấu đi, chưa nhận việc, không cập nhật, biểu mẫu chờ duyệt, chờ duyệt chuyển giai đoạn, quá tải, vấn đề quá hạn), của lớp thi công (thiếu nhật ký, vượt định mức, máy đến hạn bảo dưỡng), của lớp lưu trữ (hồ sơ chưa nộp lưu, lỗi toàn vẹn).
4. **Chuyển giai đoạn cần duyệt** (quản lý dự án, nhà xưởng): ô giai đoạn và ô chọn chế độ chuyển (Tự động, Cần duyệt, Thủ công) dưới mỗi hạng mục cấp 1.
5. **Kể, không bấm:**
   - cảnh báo được đánh giá mỗi sáng 6 giờ, leo thang mỗi giờ;
   - 7 giờ sáng mỗi người nhận một tóm tắt gộp; sáng thứ Hai quản lý dự án nhận tóm tắt tuần;
   - mỗi đợt chỉ một cảnh báo, mỗi người mỗi bậc nhận một lần.

## 6. Nguồn lực, kiểm soát và báo cáo (30 phút)

**Ai:** `demo.quanly`, `Administrator`, `demo.kysu1`, `demo.kysu2`. **Phân hệ:** 8, 9, 10, 15, 16.

1. **Khối lượng công việc** (Công việc → Khối lượng công việc):
   - mỗi người một dòng, mỗi tuần một ô: % = ngày công cần / ngày công có thể làm; trên 80 % vàng, trên 120 % đỏ;
   - Võ Tổ Trưởng quá tải nhiều tuần vì làm cả nhà phố và nhà xưởng;
   - mục **"Xung đột giữa các dự án"**: tổ trưởng (người), cần trục (máy);
   - bấm một ô: danh sách việc trong tuần; việc ở dự án người xem không được xem hiện "Dự án khác";
   - quản trị ghi nghỉ phép, bán thời gian ngay trong ô; Phạm Giám Sát đã có 3 ngày nghỉ tuần sau;
   - chi tiết công việc → **"Chiếm …% thời gian người làm"** cho việc giám sát.
2. **Hiệu suất** (Công việc → Hiệu suất):
   - theo người: việc xong, tỷ lệ đúng hạn, xong trễ, đang trễ, số lần báo tiến độ; bấm tên để xem từng dự án và các tuần trước;
   - theo dự án; **năng suất tổ đội** = khối lượng nhật ký / số công đã xác nhận;
   - đăng nhập Nguyễn Kỹ Sư: chỉ thấy chính mình.
3. **Ngân sách** (tab Ngân sách, nhà xưởng rồi nhà phố):
   - tám chỉ số BAC, PV, EV, AC, CPI, SPI, EAC, VAC; ngân sách so với thực tế theo khoản mục và hạng mục;
   - nhà xưởng có chi phí thực tế nên CPI có nghĩa; nhà phố chỉ dùng lõi, chưa có timesheet nên chưa có AC;
   - **"Điều chỉnh"** tạo bản nháp từ ngân sách đang dùng; duyệt thì bản cũ chuyển sang "Thay thế";
   - kỹ sư thấy "Không xem được ngân sách".
4. **Rủi ro, vấn đề** (nhà phố):
   - ma trận 5 × 5 của rủi ro đang mở; **Ghi rủi ro** (khả năng, ảnh hưởng, người phụ trách, cách ứng phó, hạn);
   - rủi ro "Mưa kéo dài làm chậm phần thân" → **"Đã xảy ra"** → **"Chuyển thành vấn đề"**;
   - vấn đề "Bản vẽ điện tầng 2 chưa được duyệt" quá hạn, tô đỏ, có cảnh báo; đóng vấn đề phải ghi cách giải quyết.
5. **Phát sinh** (nhà phố):
   - "Bổ sung mái che sân thượng" đã duyệt: 45 triệu đã cộng vào ngân sách, ngày bàn giao đã dời 3 ngày;
   - "Đổi gạch ốp phòng tắm" chờ duyệt: quản lý dự án **Duyệt** (hoặc từ chối, phải ghi lý do); người lập không tự duyệt được;
   - kỹ sư **Lập phát sinh** mới có việc phải dời, rồi **Lưu và gửi duyệt**.
6. **Báo cáo** (Tổng quan → Báo cáo):
   - các nhóm Tiến độ, Nhân sự, Tài chính, Kiểm soát, Thi công, Lưu trữ;
   - mở "Tiến độ các dự án": lọc, **Xuất Excel**, CSV, in, PDF có đầu trang công ty; sao chép địa chỉ trang: bộ lọc đi theo;
   - **Gửi theo lịch**: đã có lịch "Tiến độ các dự án (hằng tuần)" sáng thứ Hai cho quản lý và chỉ huy trưởng; bấm **"Gửi thử ngay"**;
   - chỉ ra: mỗi người nhận chỉ thấy phần dữ liệu họ được xem.

## 7. Kết thúc dự án và lưu trữ hồ sơ (30 phút)

**Ai:** `demo.quanly`, `demo.luutru`, `demo.chihuy`, `demo.kysu1`, `Administrator`. **Phân hệ:** 2, 13, 14, 15, 16, 17.

1. **Hồ sơ lưu trữ trong lúc làm** (quản lý dự án, nhà phố, tab **Hồ sơ lưu trữ**):
   - mỗi danh mục một hồ sơ, trạng thái **Đang lập**; dòng **"Còn thiếu:"** liệt kê danh mục bắt buộc chưa có tài liệu;
   - bấm **Cập nhật hồ sơ**: tài liệu đã duyệt (bản vẽ bản 2 vừa duyệt ở bước 3.6), biểu mẫu đã duyệt, ảnh mới được xếp vào đúng hồ sơ. Hệ thống cũng tự làm mỗi đêm;
   - mở một hồ sơ: **Sắp xếp** thứ tự; **Sửa** số ký hiệu, ngày, tác giả, số tờ, trích yếu; **Chuyển sang…** hồ sơ khác; bỏ một tài liệu ra;
   - **Thêm vào hồ sơ** tệp PDF scan "biên bản ký tay";
   - **Bản giấy:** chọn Kho A › Giá 1 › Hộp 2, số hộp, ghi chú → **Lưu chỗ để**;
   - chỉ ra: quản lý dự án **không có nút Nộp lưu**; có **Đề nghị nộp lưu**.
2. **Kết thúc dự án** (quản lý dự án, dự án `DEMO-KH01` của bước 2.1, tab Tổng quan → Kết thúc dự án):
   - xem những gì còn mở;
   - **Xuất hồ sơ dự án (ZIP)**: lập ở nền, xong có thông báo kèm liên kết tải; mở `manifest.json`: mỗi tệp có kích thước, SHA-256, nguồn;
   - **Đóng dự án** (ghi kết luận): dự án ra khỏi danh sách đang chạy, cảnh báo của nó kết thúc;
   - các hồ sơ chuyển **Chờ nộp lưu**, có thêm hồ sơ "Dữ liệu dự án" (chế độ **Hạn chế**, vì chứa ngân sách) và trao đổi; người lưu trữ được báo;
   - **Mở lại dự án** được khi cần; hồ sơ đã khóa vẫn khóa, tài liệu duyệt sau đó vào **hồ sơ bổ sung**.
3. **Người lưu trữ** (`demo.luutru`, không là thành viên dự án nào):
   - thanh bên có **Lưu trữ hồ sơ**; thấy hồ sơ của mọi dự án; số hồ sơ chờ nộp lưu; lọc theo trạng thái, năm; tìm theo tiêu đề, trích yếu;
   - DEMO-LT01: hồ sơ hợp đồng **đã nộp lưu**, có **SHA-256 của hồ sơ**, không còn nút sửa; bản giấy ở Hộp 1;
   - chọn một hồ sơ đang **Chờ nộp lưu** của DEMO-LT01 → **Nộp lưu**: hệ thống tính SHA-256 từng tài liệu rồi khóa (có **Nộp lưu các hồ sơ chờ** để nộp cả loạt);
   - **Lập gói nộp lưu** (Thông tư 05/2025/TT-BNV) → tải ZIP; mở ra thấy tệp METS, EAD, PREMIS và tài liệu;
   - **Mục lục (Excel)**; báo cáo **Mục lục hồ sơ**, **Mục lục văn bản** (Excel, PDF, in);
   - **Kiểm tra toàn vẹn**: đọc lại các tài liệu đã nộp lưu, so mã kiểm tra: không lỗi. Kể thêm: hệ thống tự kiểm một phần kho mỗi tuần, có cảnh báo khi tài liệu bị đổi hoặc mất; nhắc hồ sơ chưa nộp lưu sau 90 ngày.
4. **Không xóa được tài liệu gốc đã nộp lưu** (quản trị, ERPNext Desk `/app`): mở PM Document "Hợp đồng thi công số 08/2026/HĐ-XD" của DEMO-LT01, thử xóa: hệ thống từ chối, báo "Không xóa được: tài liệu này thuộc hồ sơ lưu trữ … đã nộp lưu".
5. **Ai xem được gì** (điện thoại):
   - chỉ huy trưởng thấy hồ sơ của nhà xưởng nhưng không có nút Cập nhật hồ sơ, không xem được hồ sơ Hạn chế;
   - kỹ sư mở tab Hồ sơ lưu trữ: được báo không xem được;
   - mỗi lần mở, tải tài liệu lưu trữ, nộp lưu, lập gói đều vào nhật ký hệ thống (xem ở bước 8.5).

## 8. Quản trị, danh mục và vận hành (20 phút)

**Ai:** `Administrator`. **Phân hệ:** 16, 17, 18, 19.

1. **Người dùng** (Quản trị → Người dùng):
   - tạo tài khoản mới (ví dụ kế toán dự án), gán nhóm quyền và **phạm vi dự án** (chỉ dự án tham gia, dự án được chọn, tất cả);
   - **Gửi liên kết đặt mật khẩu**; khóa rồi mở tài khoản; xóa tài khoản chưa dùng (tài khoản đã có dữ liệu thì bị khóa thay vì xóa); tìm kiếm.
   - Thêm người này vào nhà xưởng với vai trò "Kế toán dự án": người đó xem được Chi phí, Ngân sách.
2. **Phân quyền:**
   - nhóm quyền toàn công ty (Giám đốc, Lưu trữ, Nhân viên…): mở, sửa, **sao chép** thành nhóm mới;
   - bảng tổng hợp quyền theo nhóm và vai trò;
   - **Danh mục → Vai trò trong dự án:** mỗi vai trò là một bộ quyền sửa được (thử bỏ quyền xem chi phí của một vai trò).
3. **Danh mục** (nhóm Danh mục của thanh bên):
   - lõi: loại nút WBS, vai trò trong dự án, đội tổ, lý do chậm, khâu gây chậm;
   - lớp thi công: định mức vật tư, máy thi công, công nhân;
   - lớp lưu trữ: **danh mục hồ sơ** dạng cây (thời hạn bảo quản, bắt buộc, quy tắc tự xếp tài liệu), **kho lưu trữ** (Kho A › Giá 1 › Hộp 1–3);
   - **Mẫu biểu mẫu:** **Tạo mẫu**, **Thêm trường** (văn bản, số, ngày, chọn, hộp kiểm, bảng, ảnh, chữ ký), xem trước, **Đưa vào dùng**; mẫu đã dùng thì không sửa được, phải **Tạo phiên bản mới**; gói biên bản nghiệm thu của lớp thi công;
   - dự án mẫu "Mẫu: Nhà phố 3 tầng".
4. **Nhóm nhân viên; Nghỉ phép, năng lực; Thiết lập hệ thống:**
   - **Nhận diện thương hiệu:** đổi màu chủ đạo, xem khung xem trước đổi theo; chọn một màu rất nhạt để thấy hệ thống tự làm đậm và cảnh báo; bấm **Về mặc định** rồi **không lưu** (rời trang thì màu cũ quay lại);
   - **Đầu trang in:** chuyển giữa kiểu Doanh nghiệp và Cơ quan nhà nước (NĐ 30/2020), in thử một báo cáo để so sánh;
   - ngưỡng sức khỏe (trễ quá bao nhiêu ngày thì Đỏ, mấy ngày không cập nhật là đình trệ, tốt lên phải giữ mấy ngày).
5. **Nhật ký hệ thống:** lọc theo người, loại thao tác, thời gian; thấy các thao tác đã làm trong buổi demo (tải tài liệu lưu trữ, xuất dữ liệu, nộp lưu, cấp liên kết đặt mật khẩu); **xuất** nhật ký; **xem trước** số dòng sẽ xóa của bản cũ (không xóa thật).
6. **Giám sát hệ thống:** các mục Dịch vụ, Dữ liệu, Công việc nền (hàng đợi, tiến trình xử lý), Lưu trữ (dung lượng tệp), Người dùng và nhật ký; bấm **Làm mới**.
7. **Kể, không bấm** (vận hành):
   - cài đặt một lệnh, tự sinh mật khẩu, chạy lại an toàn; triển khai lên máy chủ có tên miền và HTTPS ([DEPLOYMENT.md](DEPLOYMENT.md));
   - cài thêm lớp ngành lên hệ thống đang chạy; ngành khác chỉ cài lõi;
   - sao lưu cơ sở dữ liệu, tệp, khóa mã hóa, kho tệp kèm SHA-256; khôi phục sang máy khác ([SAO_LUU_KHOI_PHUC.md](SAO_LUU_KHOI_PHUC.md));
   - hiệu năng đã đo: 1 triệu công việc, 200 người báo tiến độ cùng lúc, 15.000 hồ sơ lưu trữ ([HIEU_NANG.md](HIEU_NANG.md));
   - bảo mật: phân quyền theo dự án ở mọi truy vấn, tệp riêng tư kiểm quyền mỗi lần tải, không chức năng nào mở cho người chưa đăng nhập;
   - ERPNext Desk (`/app`) vẫn dùng cho mua hàng, kế toán, tài sản.

## 9. Sau buổi demo: dựng lại dữ liệu mẫu

Gỡ theo thứ tự **ngược lại** (lưu trữ → thi công → lõi), rồi dựng lại như mục 0.1:

```bash
docker compose exec backend bench --site pm.localhost execute pm_archive.pm_archive.setup.demo.down
```

```bash
docker compose exec backend bench --site pm.localhost execute pm_construction.pm_construction.setup.demo.down
```

```bash
docker compose exec backend bench --site pm.localhost execute project_manager.project_manager.setup.demo.down
```

Các lệnh này không xóa dự án `DEMO-KH01`, dự án nhập thử BOQ và tài khoản tạo ở bước 8.1. Xóa chúng trong ERPNext Desk, hoặc dùng một site riêng cho demo.

## 10. Bản rút gọn 60 phút

| Thời gian | Bước | Nội dung |
|---|---|---|
| 5 phút | 1.1, 1.3 | Giao diện, danh mục dự án |
| 10 phút | 2.4, 2.5, 2.7 | Gantt, đường găng, xem trước khi dời, baseline, đường cong S |
| 10 phút | 3.3, 3.4, 3.5, 3.7 | Báo tiến độ có lý do chậm, biểu mẫu chặn đóng việc, trao đổi thời gian thực, mất mạng |
| 10 phút | 4.2, 4.3, 4.4 | Nhật ký, nghiệm thu chuyển giai đoạn, vật tư vượt định mức |
| 5 phút | 5.1 | Cảnh báo leo thang trên điện thoại |
| 10 phút | 6.3, 6.5, 6.6 | EVM, phát sinh, báo cáo |
| 10 phút | 7.1, 7.3 | Hồ sơ lưu trữ, nộp lưu, gói TT 05/2025, kiểm tra toàn vẹn |

## 11. Đối chiếu với danh sách tính năng

| # | Phân hệ ([DANH_SACH_CHUC_NANG.md](DANH_SACH_CHUC_NANG.md)) | Bước demo |
|---|---|---|
| 1 | Giao diện làm việc | 1.1, 1.2, 1.4, 3.2, 3.4, 3.5, 3.7, 8.4 |
| 2 | Quản lý dự án và WBS | 2.1, 2.2, 2.3, 2.7, 2.8, 7.2 |
| 3 | Giao việc và cập nhật tiến độ | 2.3, 2.6, 3.1, 3.2, 3.3 |
| 4 | Lập lịch, Gantt và baseline | 2.4, 2.5, 2.6, 2.7 |
| 5 | Biểu mẫu động | 3.3, 3.4, 8.3 |
| 6 | Trao đổi, tài liệu và ảnh | 3.5, 3.6 |
| 7 | Cảnh báo, thông báo, chuyển giai đoạn | 4.3, 5.1–5.5 |
| 8 | Nguồn lực và hiệu suất | 6.1, 6.2 |
| 9 | Danh mục dự án | 1.3 |
| 10 | Kiểm soát dự án | 6.3, 6.4, 6.5 |
| 11 | Khối lượng, nhật ký, nghiệm thu | 4.1, 4.2, 4.3 |
| 12 | Vật tư, máy, nhân công, chi phí | 4.4–4.7, 6.1 |
| 13 | Lập hồ sơ lưu trữ | 7.1, 7.2, 7.3 |
| 14 | Nộp lưu và bảo quản hồ sơ | 7.3, 7.4, 7.5 |
| 15 | Thống kê, báo cáo | 6.6, 7.3 |
| 16 | Xuất, nhập dữ liệu | 2.3, 2.8, 3.4, 4.1, 6.6, 7.2, 7.3, 8.5 |
| 17 | Danh mục dùng chung | 8.2, 8.3 |
| 18 | Quản trị hệ thống | 5.3, 8.1, 8.2, 8.4, 8.5, 8.6 |
| 19 | Triển khai, sao lưu, khôi phục | 0.1, 8.7 (kể) |

Chỉ kể, không bấm trong buổi demo: lịch chạy cảnh báo và tóm tắt email (5.5), cài đặt, triển khai, sao lưu, khôi phục, số liệu hiệu năng (8.7).
