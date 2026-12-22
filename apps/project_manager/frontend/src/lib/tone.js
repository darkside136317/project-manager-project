// The one place where a state gets its colour (M13 U4). A tone is success, info, warning, danger or muted; a badge is
// "badge badge-<tone>". The same word may mean different things in different places ("Nháp" is plain for a form, a
// warning for a BOQ waiting for approval), so states are looked up in a domain first, then in the generic words.
// The layers add their own domains with registerTones (pm_construction: diary, boq, sheet; pm_archive: archive).

const GENERIC = {
  "Đã hoàn thành": "success",
  "Đã index": "success",
  "Thành công": "success",
  "Hoàn thành": "success",
  "Đang xử lý": "info",
  "Đang chạy": "info",
  "Chờ xử lý": "info",
  "Cần thao tác thủ công": "warning",
  "Chưa hỗ trợ": "warning",
  "Đã khôi phục": "success",
  "Đã bỏ qua": "muted",
  "Chưa xử lý": "warning",
  "Cảnh báo": "warning",
  "Đang kiểm kê": "info",
  "Hoàn thành có lỗi": "warning",
  "Thất bại": "danger",
  "Chờ duyệt": "warning",
  "Chờ lãnh đạo duyệt": "warning",
  "Đã duyệt": "success",
  "Đang sử dụng": "info",
  "Đã giao": "info",
  "Đã trả": "success",
  "Từ chối": "danger",
  "Mới": "warning",
  "Đã xem": "info",
  "Đã phản hồi": "success",
  "Cảnh báo tiêu hủy": "warning",
  "Một phần": "warning",
  Lỗi: "danger",
  "Có lỗi": "danger",
  "Đã tiêu hủy": "danger",
  "Phát hiện lỗi": "danger",
  "Hoạt động": "success",
  "Đã khóa": "muted",
};

const DOMAINS = {
  // task status (ERPNext Task.status) and an assignment's state
  task: { Open: "muted", Working: "info", "Pending Review": "warning", Completed: "success", Cancelled: "muted" },
  assignment: { "Chờ nhận": "warning", "Đã nhận": "info", "Từ chối": "danger", "Thu hồi": "muted", "Hoàn thành": "success" },
  // project health and project state
  health: { Xanh: "success", Vàng: "warning", Đỏ: "danger" },
  project: { "Chuẩn bị": "muted", "Đang thực hiện": "info", "Tạm dừng": "warning", Đóng: "success", Hủy: "muted", Mẫu: "muted" },
  alert: { "Đang mở": "danger", "Đã xác nhận": "info", "Đã hết": "muted" },
  // forms filled in, and form templates
  form: { Nháp: "muted", "Đã nộp": "warning", "Đã duyệt": "success", "Trả lại": "danger" },
  template: { Nháp: "warning", "Đang dùng": "success", "Ngừng dùng": "muted" },
  // a project document and its versions (DocumentsTab): "Chờ duyệt" is a new version while an older one is in use
  document: { Nháp: "warning", "Chờ duyệt": "warning", "Đã duyệt": "success", "Thay thế": "muted" },
  // budgets, risks, issues, change requests (lib/control.js)
  control: {
    Mở: "info", "Đang xử lý": "warning", "Đã xảy ra": "danger", "Đã đóng": "muted", "Đã giải quyết": "success",
    Nháp: "muted", "Chờ duyệt": "warning", "Đã duyệt": "success", "Từ chối": "danger", "Đã hủy": "muted", "Thay thế": "muted",
  },
  risk: { Cao: "danger", "Trung bình": "warning", Thấp: "success" },
  priority: { Khẩn: "danger", Cao: "warning", "Trung bình": "info", Thấp: "muted" },
  // how loaded a person is (lib/people.js)
  load: { "Quá tải": "danger", Bận: "warning", "Vừa sức": "success", Rảnh: "muted" },
};

export const TONES = ["success", "info", "warning", "danger", "muted"];

/** Add or extend a domain (a layer's own states). */
export function registerTones(domain, map) {
  DOMAINS[domain] = { ...(DOMAINS[domain] || {}), ...map };
}

export function toneFor(value, domain = "") {
  return (domain && DOMAINS[domain]?.[value]) || GENERIC[value] || "muted";
}

export const badgeClass = (value, domain = "") => `badge badge-${toneFor(value, domain)}`;
