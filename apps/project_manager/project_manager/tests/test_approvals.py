"""M13 U5: the "Chờ tôi duyệt" box and the home page.

Each provider lists an entry for exactly the people its action lets decide (helpers.check_listing tries the action as
every user, undone afterwards). The forms' provider is checked in test_forms.py, the phases' in test_alerts.py, the
layers' in their own tests.

Run: bench --site <site> run-tests --app project_manager --module project_manager.tests.test_approvals
"""

from unittest.mock import patch

import frappe
from frappe.utils import add_days, nowdate

from project_manager.project_manager import constants as C
from project_manager.project_manager import extensions, policy
from project_manager.project_manager.api import boot
from project_manager.project_manager.services import approvals, assignments, control, documents, home, progress
from project_manager.project_manager.setup import install
from project_manager.tests.helpers import (
    TAG,
    PMTestCase,
    add_member,
    check_listing,
    drop_project,
    drop_user,
    make_project,
    make_task,
    make_user,
    memory_store,
)

ADMIN = f"ap.admin.{TAG}@example.com"
MANAGER = f"ap.manager.{TAG}@example.com"
COMMANDER = f"ap.commander.{TAG}@example.com"
ENGINEER = f"ap.engineer.{TAG}@example.com"
LEAD = f"ap.lead.{TAG}@example.com"
OUTSIDER = f"ap.outsider.{TAG}@example.com"
USERS = (ADMIN, MANAGER, COMMANDER, ENGINEER, LEAD, OUTSIDER)


def as_user(user, fn, /, *args, **kwargs):
    frappe.set_user(user)
    policy.clear_cache()
    try:
        return fn(*args, **kwargs)
    finally:
        frappe.set_user("Administrator")
        policy.clear_cache()


class ApprovalsBase(PMTestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        frappe.set_user("Administrator")
        install.seed_all()
        make_user(ADMIN, [C.ADMIN_ROLE])
        for user in USERS[1:]:
            make_user(user, [C.STAFF_ROLE])
        cls.project, cls.other = make_project("AP"), make_project("AP khác")
        frappe.db.set_value("Project", cls.project, {"pm_manager": MANAGER, "pm_state": "Đang thực hiện"})
        for user, role in ((MANAGER, "Quản lý dự án"), (COMMANDER, "Chỉ huy trưởng"), (ENGINEER, "Kỹ sư"),
                           (LEAD, "Tổ trưởng")):
            add_member(cls.project, user, role)
        add_member(cls.other, OUTSIDER, "Quản lý dự án")  # approves everything, but in another project
        frappe.db.commit()

    @classmethod
    def tearDownClass(cls):
        frappe.set_user("Administrator")
        for project in (cls.project, cls.other):
            drop_project(project)
        for user in USERS:
            frappe.db.delete("Notification Log", {"for_user": user})
            drop_user(user)
        frappe.db.commit()
        policy.clear_cache()
        super().tearDownClass()


class TestProviders(ApprovalsBase):
    def test_finished_work_waits_for_its_reviewer(self):
        task = make_task(self.project, "Đổ bê tông sàn", pm_reviewer=ENGINEER, exp_start_date=nowdate(),
                         exp_end_date=add_days(nowdate(), 3))
        frappe.db.set_value("Task", task, {"status": C.REVIEW, "progress": 100})
        seen = check_listing(self, approvals.tasks_to_review, task, lambda: progress.review(task, True), USERS)
        self.assertEqual({u for u, listed in seen.items() if listed}, {ADMIN, MANAGER, COMMANDER, ENGINEER})

    def test_an_assignment_waits_for_its_assignee(self):
        task = make_task(self.project, "Lắp cốp pha cột")
        assignment = as_user(MANAGER, assignments.assign, task, C.RESPONSIBLE, user=ENGINEER)
        seen = check_listing(self, approvals.assignments_to_answer, assignment,
                             lambda: assignments.respond(assignment, True), USERS)
        self.assertEqual({u for u, listed in seen.items() if listed}, {ENGINEER})
        group = as_user(ENGINEER, approvals.assignments_to_answer, ENGINEER)
        self.assertEqual(group["items"][0]["route"], f"/pm/cong-viec/{task}")

    def test_a_change_request_waits_for_who_approves_changes(self):
        change = as_user(ENGINEER, control.save_change, self.project, {"title": "Thêm cửa sổ", "cost_impact": 5})
        as_user(ENGINEER, control.submit_change, change["name"])
        seen = check_listing(self, approvals.changes_to_decide, change["name"],
                             lambda: control.decide(change["name"], False, "Không cần"), USERS)
        self.assertEqual({u for u, listed in seen.items() if listed}, {ADMIN, MANAGER})  # the engineer asked for it
        mine = as_user(MANAGER, control.save_change, self.project, {"title": "Đổi màu sơn"})
        as_user(MANAGER, control.submit_change, mine["name"])
        self.assertNotIn(mine["name"], [i["name"] for i in as_user(MANAGER, approvals.changes_to_decide, MANAGER)["items"]])

    def test_a_document_waits_for_who_approves_in_the_project(self):
        memory_store(self)
        doc = as_user(ENGINEER, documents.create, self.project, "Mặt bằng móng", b"%PDF-1.4 mb", "mb.pdf", "Bản vẽ", None)
        seen = check_listing(self, approvals.documents_to_approve, doc.name, lambda: documents.approve(doc.name, 1), USERS)
        self.assertEqual({u for u, listed in seen.items() if listed}, {ADMIN, MANAGER, COMMANDER})
        item = as_user(MANAGER, approvals.documents_to_approve, MANAGER)["items"][0]
        self.assertTrue(item["route"].endswith(f"/tai-lieu?tai-lieu={doc.name}"))
        self.assertEqual(item["project_title"], frappe.db.get_value("Project", self.project, "project_name"))
        as_user(MANAGER, documents.approve, doc.name, 1)
        self.assertIsNone(as_user(MANAGER, approvals.documents_to_approve, MANAGER))  # approved: gone


class TestBox(ApprovalsBase):
    def test_groups_count_and_the_badge(self):
        change = as_user(ENGINEER, control.save_change, self.project, {"title": "Thêm lan can"})
        as_user(ENGINEER, control.submit_change, change["name"])
        result = as_user(MANAGER, approvals.waiting, MANAGER)
        kinds = {g["type"]: g for g in result["groups"]}
        self.assertEqual(kinds["change"]["count"], 1)
        self.assertEqual(result["total"], sum(g["count"] for g in result["groups"]))
        self.assertEqual(as_user(ENGINEER, approvals.waiting, ENGINEER)["total"], 0)
        frappe.set_user(MANAGER)
        policy.clear_cache()
        try:
            item = next(i for g in boot.build_boot()["nav"] for i in g["items"] if i["route"] == "/pm/cho-duyet")
        finally:
            frappe.set_user("Administrator")
        self.assertEqual((item["label"], item["badge"]), ("Chờ tôi duyệt", result["total"]))

    def test_a_failing_provider_is_left_out(self):
        with patch.object(extensions, "approval_providers", return_value=["no.such.provider"]), \
                patch.object(frappe, "log_error") as logged:
            result = approvals.waiting(MANAGER)
        logged.assert_called()
        self.assertIsInstance(result["total"], int)

    def test_a_group_keeps_the_newest_twenty(self):
        items = [{"title": str(i), "project": self.project, "since": f"2026-12-{i:02d} 08:00:00", "route": "/pm"}
                 for i in range(1, 26)]
        group = approvals.group("x", "X", "inbox", items, 25)
        self.assertEqual((group["count"], len(group["items"]), group["items"][0]["title"]), (25, 20, "25"))
        self.assertIsNone(approvals.group("x", "X", "inbox", []))


class TestHome(ApprovalsBase):
    def test_top_entries_take_every_kind_in_turn(self):
        archive = {"type": "archive_file", "label": "A", "icon": "archive",
                   "items": [{"name": f"a{i}", "since": f"2026-12-2{i} 08:00:00"} for i in range(5, 0, -1)]}
        change = {"type": "change", "label": "C", "icon": "git-pull-request",
                  "items": [{"name": "c1", "since": "2026-12-01 08:00:00"}]}
        top = home.top_approvals([archive, change], 3)
        self.assertEqual([i["name"] for i in top], ["a5", "c1", "a4"])
        self.assertEqual(top[1]["type"], "change")

    def test_my_week_and_the_page(self):
        late = make_task(self.project, "Việc trễ", exp_start_date=add_days(nowdate(), -6),
                         exp_end_date=add_days(nowdate(), -2))
        soon = make_task(self.project, "Việc tuần này", exp_start_date=nowdate(), exp_end_date=add_days(nowdate(), 3))
        later = make_task(self.project, "Việc tháng sau", exp_start_date=nowdate(), exp_end_date=add_days(nowdate(), 30))
        frappe.db.set_value("Task", late, "pm_is_overdue", 1)
        for task in (late, soon, later):
            assignment = as_user(MANAGER, assignments.assign, task, C.RESPONSIBLE, user=ENGINEER)
            as_user(ENGINEER, assignments.respond, assignment, True)
        page = as_user(ENGINEER, home.home)
        week = page["tasks"]
        self.assertEqual((week["late"], week["week"]), (1, 1))
        self.assertEqual([(r["name"], r["bucket"]) for r in week["rows"]], [(late, "late"), (soon, "week")])
        self.assertEqual(page["approvals"]["total"], 0)
        self.assertIn(self.project, [r.name for r in page["projects"]["rows"]])
        self.assertNotIn(self.other, [r.name for r in page["projects"]["rows"]])
        self.assertFalse(page["all_projects"])
        self.assertNotIn("Tạo dự án", [a["label"] for a in page["actions"]])
        self.assertTrue(any(e["project"] == self.project for e in page["activity"]))  # the assignments just made
        outsider = as_user(OUTSIDER, home.home)
        self.assertFalse([e for e in outsider["activity"] if e["project"] == self.project])
