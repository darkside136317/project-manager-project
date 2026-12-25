"""Archive files waiting for the archivist (hook `pm_approvals`, the core's services/approvals.py).

The check is the one of the filing actions (api/archive._archivist): permissions.manages_everything. A file without
items cannot be filed (locking.request skips it), so it is not listed either.
"""

import frappe
from frappe import _
from frappe.utils import cint

from pm_archive.pm_archive import constants as A
from pm_archive.pm_archive import permissions as P
from project_manager.project_manager.services.approvals import CANDIDATES, LIMIT, group


def files_to_file(user: str) -> dict | None:
    if not P.manages_everything(user):
        return None
    rows = frappe.get_all("PM Archive File", filters={"status": A.WAITING, "item_count": [">", 0]},
                          fields=["name", "project", "file_number", "title", "item_count", "waiting_since", "creation"],
                          order_by="waiting_since desc", limit_page_length=CANDIDATES)
    return group("archive_file", _("Hồ sơ chờ nộp lưu"), "archive", [
        {"title": f"{row.file_number or ''} {row.title or ''}".strip() or row.name, "project": row.project,
         "since": row.waiting_since or row.creation, "route": f"/pm/luu-tru/{row.name}", "name": row.name,
         "note": _("{0} tài liệu").format(cint(row.item_count))} for row in rows[:LIMIT]],
        frappe.db.count("PM Archive File", {"status": A.WAITING, "item_count": [">", 0]}))
