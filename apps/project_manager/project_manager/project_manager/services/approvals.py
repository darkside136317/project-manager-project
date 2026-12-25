"""What waits for the user's decision, across every project they work on (M13 U5, the "Chờ tôi duyệt" box).

The hook `pm_approvals` (extensions.py) lists the providers: the core's below, then the layers'. Each one receives the
user and returns a group made by `group()` (or a list of them, or None). A provider decides who may act with the very
function the action itself calls (progress.may_review, forms.may_approve, control.may_decide...), so every entry is
one the user can open and decide on; the screens keep the buttons, this only points there.
"""

import frappe
from frappe import _
from frappe.utils import cint

from project_manager.project_manager import constants as C
from project_manager.project_manager import extensions
from project_manager.project_manager.policy import get_access, project_sql, teams_of
from project_manager.project_manager.services import assignments, control, documents, forms, phases, progress

LIMIT = 20  # entries a group carries (its count says how many there are)
CANDIDATES = 300  # rows a provider reads before its own check
SPA_TASK = "/pm/cong-viec/{}"
SPA_FORM = "/pm/bieu-mau/{}"
SPA_TAB = "/pm/du-an/{}/{}"


def group(kind: str, label: str, icon: str, items: list[dict], count: int | None = None) -> dict | None:
    """One kind of waiting entry: the newest `LIMIT` of them, with the project names filled in. Nothing waiting: None.
    An item is {"title", "project", "since", "route"} and may add "note" (who sent it, the amount...)."""
    if not items:
        return None
    items = sorted(items, key=lambda item: str(item.get("since") or ""), reverse=True)[:LIMIT]
    names = project_titles({item.get("project") for item in items})
    for item in items:
        item.setdefault("project_title", names.get(item.get("project")) or item.get("project"))
    return {"type": kind, "label": label, "icon": icon, "count": max(cint(count), len(items)), "items": items}


def project_titles(projects) -> dict:
    projects = [p for p in projects if p]
    return dict(frappe.get_all("Project", filters={"name": ["in", projects]}, fields=["name", "project_name"],
                               as_list=True)) if projects else {}


def _label(row) -> str:
    return f"{row.pm_wbs_code or ''} {row.subject}".strip()


def waiting(user: str | None = None) -> dict:
    """Every provider's groups for `user` (a provider that fails is logged and left out), and the total."""
    user = user or frappe.session.user
    groups = []
    for provider in [*CORE, *extensions.approval_providers()]:
        try:
            result = (frappe.get_attr(provider) if isinstance(provider, str) else provider)(user)
        except Exception:
            frappe.log_error(title=f"pm_approvals: {getattr(provider, '__name__', provider)}")
            continue
        for entry in result if isinstance(result, list | tuple) else [result]:
            if isinstance(entry, dict) and entry.get("items"):
                groups.append(entry)
    return {"groups": groups, "total": sum(cint(g["count"]) for g in groups)}


def count(user: str | None = None) -> int:
    """The sidebar's badge."""
    return waiting(user)["total"]


# --- the core's providers ---------------------------------------------------------------------------------------------

def tasks_to_review(user: str) -> dict | None:
    """Finished work waiting for its reviewer (progress.review)."""
    rows = frappe.get_list("Task", filters={"status": C.REVIEW}, fields=["name", "subject", "pm_wbs_code", "project",
                                                                        "pm_reviewer", "modified"],
                           order_by="modified desc", limit_page_length=CANDIDATES, user=user)
    rows = [row for row in rows if progress.may_review(row, user)]
    return group("task_review", _("Công việc chờ duyệt"), "badge-check", [
        {"title": _label(row), "project": row.project, "since": row.modified, "route": SPA_TASK.format(row.name),
         "name": row.name} for row in rows[:LIMIT]], len(rows))


def assignments_to_answer(user: str) -> dict | None:
    """Assignments given to the user or their team, waiting to be accepted or declined (assignments.respond)."""
    rows = frappe.db.sql(
        f"""select a.name, a.task, a.user, a.team, a.raci, a.assigned_by, a.assigned_on,
                   t.subject, t.pm_wbs_code, t.project
            from `tabPM Task Assignment` a join `tabTask` t on t.name = a.task
            where a.is_active = 1 and a.state = %(pending)s and (a.user = %(user)s or a.team in %(teams)s)
              and {project_sql(get_access(user).read, 't.project') or '1=1'}
            order by a.assigned_on desc limit {CANDIDATES}""",
        {"pending": C.PENDING, "user": user, "teams": tuple(teams_of(user)) or ("",)}, as_dict=True)
    rows = [row for row in rows if assignments.is_own(row, user)]
    who = full_names({row.assigned_by for row in rows[:LIMIT]})
    return group("assignment", _("Việc giao chờ nhận"), "user-check", [
        {"title": _label(row), "project": row.project, "since": row.assigned_on, "route": SPA_TASK.format(row.task),
         "name": row.name, "note": _("Vai trò {0}, giao bởi {1}").format(row.raci, who.get(row.assigned_by) or row.assigned_by)}
        for row in rows[:LIMIT]], len(rows))


def forms_to_approve(user: str) -> dict | None:
    """Submitted forms the user may approve, their own excepted (forms.approve)."""
    result = forms.waiting_for(user, LIMIT)
    return group("form", _("Biểu mẫu chờ duyệt"), "clipboard-list", [
        {"title": row.title, "project": row.project, "since": row.submitted_on, "route": SPA_FORM.format(row.name),
         "name": row.name, "note": _("Nộp bởi {0}").format(row.get("who") or row.submitted_by)}
        for row in result["rows"]], result["total"])


def changes_to_decide(user: str) -> dict | None:
    """Change requests waiting for a decision the user may take (control.decide)."""
    rows = frappe.get_list("PM Change Request", filters={"status": control.WAITING},
                           fields=["name", "title", "project", "requested_by", "submitted_on", "cost_impact", "days_impact"],
                           order_by="submitted_on desc", limit_page_length=CANDIDATES, user=user)
    rows = [row for row in rows if control.may_decide(row, user)]
    who = full_names({row.requested_by for row in rows[:LIMIT]})
    return group("change", _("Phát sinh chờ quyết định"), "git-pull-request", [
        {"title": row.title, "project": row.project, "since": row.submitted_on,
         "route": SPA_TAB.format(row.project, "phat-sinh"), "name": row.name,
         "note": _("Đề nghị bởi {0}").format(who.get(row.requested_by) or row.requested_by)} for row in rows[:LIMIT]],
        len(rows))


def documents_to_approve(user: str) -> dict | None:
    """Documents whose newest version is not approved yet, in projects where the user approves (documents.approve)."""
    rows = frappe.get_list("PM Document", filters={"status": documents.DRAFT},
                           fields=["name", "title", "project", "current_version", "updated_on"],
                           order_by="updated_on desc", limit_page_length=CANDIDATES, user=user)
    rights = {project: documents.may_approve(project, user) for project in {row.project for row in rows}}
    rows = [row for row in rows if rights[row.project]]
    return group("document", _("Tài liệu chờ duyệt"), "folder-open", [
        {"title": row.title, "project": row.project, "since": row.updated_on, "name": row.name,
         "route": f"{SPA_TAB.format(row.project, 'tai-lieu')}?tai-lieu={row.name}",
         "note": _("Bản {0}").format(row.current_version)} for row in rows[:LIMIT]], len(rows))


def phases_to_pass(user: str) -> dict | None:
    """Phases whose conditions are met, waiting for the manager to pass them (phases.pass_phase)."""
    rows = frappe.get_list("Task", filters={"pm_gate_state": phases.WAITING},
                           fields=["name", "subject", "pm_wbs_code", "project", "modified"],
                           order_by="modified desc", limit_page_length=CANDIDATES, user=user)
    rows = [row for row in rows if phases.may_pass(row.project, user)]
    return group("phase", _("Giai đoạn chờ chuyển"), "flag", [
        {"title": _label(row), "project": row.project, "since": row.modified, "name": row.name,
         "route": SPA_TAB.format(row.project, "tong-quan")} for row in rows[:LIMIT]], len(rows))


def full_names(users) -> dict:
    users = [u for u in users if u]
    return dict(frappe.get_all("User", filters={"name": ["in", users]}, fields=["name", "full_name"],
                               as_list=True)) if users else {}


CORE = (tasks_to_review, assignments_to_answer, forms_to_approve, changes_to_decide, documents_to_approve, phases_to_pass)
