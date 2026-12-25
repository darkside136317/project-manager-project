"""The home page (M13 U5): what waits for the user, their work of the coming week, their projects, what happened.

Everything comes from the services the other screens use (approvals, work.my_tasks, alerts, portfolio, timeline), so
the home page shows nothing the user could not see there.
"""

import frappe
from frappe import _
from frappe.utils import add_days, cint, getdate, nowdate

from project_manager.project_manager import constants as C
from project_manager.project_manager.constants import SPA_HOME
from project_manager.project_manager.policy import get_access, has_capability
from project_manager.project_manager.services import alerts, approvals, portfolio, timeline, work

TOP_APPROVALS = 5
WEEK_TASKS = 8
PROJECTS = 5
ACTIVITY = 40  # entries read; the screen groups the runs of one person and kind and shows the first ones


def home() -> dict:
    user = frappe.session.user
    waiting = approvals.waiting(user)
    tasks = my_week()
    open_alerts = alerts.open_count(user)
    return {
        "today": nowdate(),
        "approvals": {"total": waiting["total"], "groups": [{k: g[k] for k in ("type", "label", "icon", "count")}
                                                            for g in waiting["groups"]],
                      "top": top_approvals(waiting["groups"]),
                      "archive": next((g for g in waiting["groups"] if g["type"] == "archive_file"), None)},
        "tasks": tasks,
        "alerts_open": open_alerts,
        "projects": portfolio.summary(PROJECTS),
        "activity": recent(),
        "actions": quick_actions(),
        "all_projects": get_access(user).read is None,
        "can_view_all": has_capability("portfolio.view_all"),
    }


def top_approvals(groups, limit: int = TOP_APPROVALS) -> list[dict]:
    """A few waiting entries, every kind in turn (the newest of each, then the next ones), so one long queue (13 archive
    files) does not hide the rest."""
    queues = [[{**item, "type": g["type"], "label": g["label"], "icon": g["icon"]} for item in g["items"]]
              for g in groups if g["items"]]
    queues.sort(key=lambda queue: str(queue[0].get("since") or ""), reverse=True)  # a group's items: newest first
    out, depth = [], 0
    while len(out) < limit and any(len(queue) > depth for queue in queues):
        out.extend(queue[depth] for queue in queues if len(queue) > depth)
        depth += 1
    return out[:limit]


def my_week() -> dict:
    """The user's live work: late, due today, due in the next 7 days (work.my_tasks, one row per task)."""
    result = work.my_tasks(limit=200)
    today = getdate(nowdate())
    week_end = getdate(add_days(today, 7))
    seen, rows = set(), []
    late = due_today = due_week = 0
    for row in result["rows"]:
        if row.name in seen or row.status in (C.COMPLETED, C.CANCELLED):
            continue
        seen.add(row.name)
        end = getdate(row.exp_end_date) if row.exp_end_date else None
        if cint(row.pm_is_overdue):
            bucket = "late"
            late += 1
        elif end and end == today:
            bucket = "today"
            due_today += 1
        elif end and today < end <= week_end:
            bucket = "week"
        else:
            continue
        if bucket != "late":
            due_week += 1
        rows.append({k: row.get(k) for k in ("name", "subject", "pm_wbs_code", "project", "project_name", "status",
                                             "status_label", "progress", "exp_end_date", "pm_delay_days", "state",
                                             "raci")} | {"bucket": bucket})
    order = {"late": 0, "today": 1, "week": 2}
    rows.sort(key=lambda r: (order[r["bucket"]], str(r["exp_end_date"] or "")))
    return {"late": late, "today": due_today, "week": due_week, "pending": cint(result["counts"].get("pending")),
            "rows": rows[:WEEK_TASKS], "more": len(rows) > WEEK_TASKS}


def recent(limit: int = ACTIVITY) -> list[dict]:
    """The newest entries of the projects' discussions and changes the user may read (PM Activity's own rules)."""
    rows = frappe.get_list("PM Activity", filters={"is_deleted": 0}, fields=timeline.FIELDS, order_by="name desc",
                           limit_page_length=limit)
    entries = timeline.decorate(rows, with_task=True)
    titles = approvals.project_titles({row.project for row in rows})
    for entry, row in zip(entries, rows, strict=True):
        entry["project"] = row.project
        entry["project_title"] = titles.get(row.project) or row.project
    return entries


def quick_actions() -> list[dict]:
    """Buttons to start the common work, by what the user may do."""
    actions = []
    if has_capability("project.create"):
        actions.append({"label": _("Tạo dự án"), "route": f"{SPA_HOME}/du-an?tao=1", "icon": "plus"})
    actions.append({"label": _("Việc của tôi"), "route": f"{SPA_HOME}/viec-cua-toi", "icon": "clipboard-check"})
    if has_capability("portfolio.view_all") or get_access().read is None:
        actions.append({"label": _("Danh mục dự án"), "route": f"{SPA_HOME}/danh-muc-du-an", "icon": "chart-bar"})
    actions.append({"label": _("Báo cáo"), "route": f"{SPA_HOME}/bao-cao", "icon": "file-chart-column"})
    if has_capability("forms.manage"):
        actions.append({"label": _("Mẫu biểu mẫu"), "route": f"{SPA_HOME}/bieu-mau-mau", "icon": "clipboard-list"})
    return actions
