"""What waits for a decision in the construction layer (hook `pm_approvals`, the core's services/approvals.py).

Each provider decides with the check its action uses: boq.may_approve, diary.may_confirm, labour.may_confirm,
materials.may_issue.
"""

import frappe
from frappe import _
from frappe.utils import flt, getdate

from pm_construction.pm_construction import constants as K
from pm_construction.pm_construction.services import boq, diary, labour, materials
from project_manager.project_manager.policy import get_access
from project_manager.project_manager.services.approvals import CANDIDATES, LIMIT, full_names, group

SPA_TAB = "/pm/du-an/{}/{}"
CLOSED_REQUESTS = ("Issued", "Stopped", "Cancelled")


def _day(value) -> str:
    return getdate(value).strftime("%d/%m/%Y") if value else ""


def boqs_to_approve(user: str) -> dict | None:
    """Draft BOQ versions, approved by whoever plans the project (boq.approve)."""
    rows = frappe.get_list("PMC BOQ", filters={"status": K.BOQ_DRAFT},
                           fields=["name", "project", "version_no", "title", "item_count", "imported_on"],
                           order_by="imported_on desc", limit_page_length=CANDIDATES, user=user)
    rights = {project: boq.may_approve(project, user) for project in {row.project for row in rows}}
    rows = [row for row in rows if rights[row.project]]
    return group("boq", _("BOQ chờ duyệt"), "sheet", [
        {"title": _("BOQ bản {0}: {1}").format(row.version_no, row.title or ""), "project": row.project,
         "since": row.imported_on, "route": SPA_TAB.format(row.project, "boq"), "name": row.name,
         "note": _("{0} dòng").format(row.item_count or 0)} for row in rows[:LIMIT]], len(rows))


def diaries_to_confirm(user: str) -> dict | None:
    """Submitted site diaries (diary.confirm)."""
    rows = frappe.get_list("PMC Site Diary", filters={"status": K.DIARY_SUBMITTED},
                           fields=["name", "project", "diary_date", "author", "submitted_on"],
                           order_by="submitted_on desc", limit_page_length=CANDIDATES, user=user)
    rights = {project: diary.may_confirm(project, user) for project in {row.project for row in rows}}
    rows = [row for row in rows if rights[row.project]]
    who = full_names({row.author for row in rows[:LIMIT]})
    return group("diary", _("Nhật ký chờ xác nhận"), "notebook-pen", [
        {"title": _("Nhật ký ngày {0}").format(_day(row.diary_date)), "project": row.project, "since": row.submitted_on,
         "route": diary.SPA_DIARY.format(row.project, getdate(row.diary_date)), "name": row.name,
         "note": _("Nộp bởi {0}").format(who.get(row.author) or row.author or "")} for row in rows[:LIMIT]], len(rows))


def sheets_to_confirm(user: str) -> dict | None:
    """Submitted crew attendance sheets (labour.confirm)."""
    rows = frappe.get_list("PMC Crew Attendance", filters={"status": K.SHEET_SUBMITTED},
                           fields=["name", "project", "attendance_date", "team", "total_man_days", "author", "submitted_on"],
                           order_by="submitted_on desc", limit_page_length=CANDIDATES, user=user)
    rights = {project: labour.may_confirm(project, user) for project in {row.project for row in rows}}
    rows = [row for row in rows if rights[row.project]]
    teams = {row.team for row in rows[:LIMIT] if row.team}
    crews = dict(frappe.get_all("PM Team", filters={"name": ["in", list(teams)]}, fields=["name", "team_name"],
                                as_list=True)) if teams else {}
    return group("attendance", _("Chấm công chờ xác nhận"), "hard-hat", [
        {"title": _("Chấm công {0} ngày {1}").format(crews.get(row.team) or row.team or "", _day(row.attendance_date)),
         "project": row.project, "since": row.submitted_on, "route": SPA_TAB.format(row.project, "cham-cong"),
         "name": row.name, "note": _("{0} công").format(flt(row.total_man_days, 1))} for row in rows[:LIMIT]], len(rows))


def requests_to_issue(user: str) -> dict | None:
    """Material requests not fully handed out, for whoever keeps the project's store (materials.issue)."""
    filters = {"docstatus": 1, "pm_project": ["is", "set"], "status": ["not in", CLOSED_REQUESTS]}
    readable = get_access(user).read
    if readable is not None:
        if not readable:
            return None
        filters["pm_project"] = ["in", list(readable)]
    heads = frappe.get_all("Material Request", filters=filters,
                           fields=["name", "pm_project", "schedule_date", "owner", "creation"],
                           order_by="creation desc", limit_page_length=CANDIDATES)
    rights = {project: materials.may_issue(project, user) for project in {head.pm_project for head in heads}}
    heads = [head for head in heads if rights[head.pm_project]]
    if heads:
        left = {row.parent for row in frappe.get_all(
            "Material Request Item", filters={"parent": ["in", [h.name for h in heads]]},
            fields=["parent", "stock_qty", "ordered_qty"], limit_page_length=0)
            if flt(row.stock_qty) - flt(row.ordered_qty) > 0}
        heads = [head for head in heads if head.name in left]  # the screen's "open" (materials.requests)
    who = full_names({head.owner for head in heads[:LIMIT]})
    return group("material_request", _("Đề xuất vật tư chờ cấp"), "package", [
        {"title": _("Đề xuất {0}").format(head.name), "project": head.pm_project, "since": head.creation,
         "route": SPA_TAB.format(head.pm_project, "vat-tu"), "name": head.name,
         "note": _("{0}, cần ngày {1}").format(who.get(head.owner) or head.owner, _day(head.schedule_date))}
        for head in heads[:LIMIT]], len(heads))
