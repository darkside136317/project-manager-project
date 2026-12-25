"""Everything the SPA needs at start-up: who the user is, what the sidebar shows, which screens they may use."""

import json

import frappe
from werkzeug.wrappers import Response

from project_manager import __version__
from project_manager.project_manager import extensions
from project_manager.project_manager.constants import ADMIN_SCREENS, SPA_HOME
from project_manager.project_manager.policy import capabilities_of, get_access, has_capability, is_admin, is_staff
from project_manager.project_manager.services import alerts, approvals, branding, projects

GROUP_OVERVIEW = "Tổng quan"
GROUP_WORK = "Công việc"
GROUP_CATALOGUES = "Danh mục"
GROUP_ADMIN = "Quản trị"


def _can_read(doctype) -> bool:
    try:
        return bool(frappe.has_permission(doctype, "read"))
    except Exception:  # a DocType missing on this site must not break the whole shell
        return False


def _with_permissions(entries) -> list:
    return [{**e, "permissions": {p: bool(frappe.has_permission(e["doctype"], p))
                                  for p in ("create", "write", "delete")}} for e in entries]


def _admin_nav() -> list:
    """Administration: the administrators' pages, then the settings screens the user may read."""
    items = []
    if has_capability("users.manage"):
        items += [
            {"label": "Người dùng", "route": f"{SPA_HOME}/quan-tri/nguoi-dung", "icon": "users"},
            {"label": "Phân quyền", "route": f"{SPA_HOME}/quan-tri/phan-quyen", "icon": "shield-check"},
        ]
    if has_capability("logs.view"):
        items.append({"label": "Nhật ký hệ thống", "route": f"{SPA_HOME}/quan-tri/nhat-ky", "icon": "scroll-text"})
    if has_capability("monitor.view"):
        items.append({"label": "Giám sát hệ thống", "route": f"{SPA_HOME}/quan-tri/giam-sat", "icon": "gauge"})
    items += [{"label": e["label"], "route": f"{SPA_HOME}/quan-tri/{e['slug']}", "icon": e["icon"]}
              for e in ADMIN_SCREENS if _can_read(e["doctype"])]
    return [{"group": GROUP_ADMIN, "items": items}] if items else []


def _open_alerts(user) -> int:
    """Open alerts the user was told of (the sidebar's badge)."""
    try:
        return alerts.open_count(user)
    except Exception:  # before the first migrate of M7
        return 0


def build_boot() -> dict:
    """Sidebar sections filtered by the user's permissions (the server still enforces every call)."""
    user = frappe.session.user
    nav = [{"group": GROUP_OVERVIEW, "items": [
               {"label": "Tổng quan", "route": SPA_HOME, "icon": "layout-dashboard"},
               {"label": "Danh mục dự án", "route": f"{SPA_HOME}/danh-muc-du-an", "icon": "chart-bar"},
               {"label": "Báo cáo", "route": f"{SPA_HOME}/bao-cao", "icon": "file-chart-column"}]},
           {"group": GROUP_WORK, "items": [
               {"label": "Việc của tôi", "route": f"{SPA_HOME}/viec-cua-toi", "icon": "clipboard-check"},
               {"label": "Chờ tôi duyệt", "route": f"{SPA_HOME}/cho-duyet", "icon": "inbox",
                "badge": approvals.count(user)},
               {"label": "Cảnh báo", "route": f"{SPA_HOME}/canh-bao", "icon": "bell", "badge": _open_alerts(user)},
               {"label": "Khối lượng công việc", "route": f"{SPA_HOME}/khoi-luong-cong-viec", "icon": "calendar-clock"},
               {"label": "Hiệu suất", "route": f"{SPA_HOME}/hieu-suat", "icon": "trending-up"},
               {"label": "Dự án", "route": f"{SPA_HOME}/du-an", "icon": "folder-kanban"}]}]
    if has_capability("forms.manage"):
        nav[-1]["items"].append({"label": "Mẫu biểu mẫu", "route": f"{SPA_HOME}/bieu-mau-mau", "icon": "clipboard-list"})
    masters = [m for m in extensions.masters() if _can_read(m["doctype"])]
    for item in extensions.nav_items(user):  # the industry layers' screens, in a group they name
        group = next((g for g in nav if g["group"] == item.get("group")), None)
        if group is None:
            group = {"group": item.get("group") or GROUP_WORK, "items": []}
            nav.append(group)
        group["items"].append({k: item[k] for k in ("label", "route", "icon", "badge") if k in item})
    if masters:
        nav.append({"group": GROUP_CATALOGUES, "items": [
            {"label": m["label"], "route": f"{SPA_HOME}/danh-muc/{m['slug']}", "icon": m["icon"]} for m in masters]})
    nav.extend(_admin_nav())
    access = get_access(user)
    return {
        "user": {"name": user, "full_name": frappe.utils.get_fullname(user), "roles": frappe.get_roles(user),
                 "capabilities": sorted(capabilities_of(user)), "is_admin": is_admin(user),
                 "all_projects": access.read is None},
        "company": frappe.defaults.get_user_default("company") or frappe.defaults.get_global_default("company"),
        "brand": branding.public(),  # name, logo, colour, icons of the company (services/branding.py)
        "site": frappe.local.site,  # the realtime namespace (lib/realtime.js)
        "modules": extensions.spa_modules(),  # screens of the installed layers (frontend/src/modules.js)
        "version": __version__,
        "home": SPA_HOME,
        "nav": nav,
        "pinned": projects.pinned(user),  # the projects pinned to the sidebar (M13)
        "masters": _with_permissions(masters),
        "admin": _with_permissions([e for e in ADMIN_SCREENS if _can_read(e["doctype"])]),
    }


@frappe.whitelist()
def get_boot():
    if not is_staff():
        frappe.throw("Bạn không có quyền truy cập", frappe.PermissionError)
    return build_boot()


@frappe.whitelist(methods=["GET"])
def csrf_token():
    """A fresh CSRF token: a page that came from the offline cache may hold one of an earlier session."""
    if not is_staff():
        frappe.throw("Bạn không có quyền truy cập", frappe.PermissionError)
    return frappe.sessions.get_csrf_token()


@frappe.whitelist()
def brand():
    """The company's brand as the shell uses it, e.g. to apply a colour just saved without reloading the page."""
    if not is_staff():
        frappe.throw("Bạn không có quyền truy cập", frappe.PermissionError)
    return branding.public()


@frappe.whitelist(allow_guest=True, methods=["GET"])
def manifest():
    """The PWA manifest in the company's name, colour and icons. Browsers fetch it without the session cookie, and
    it holds nothing the sign-in page does not already show."""
    response = Response(json.dumps(branding.manifest(), ensure_ascii=False), content_type="application/manifest+json")
    response.headers["Cache-Control"] = "no-cache"
    return response
