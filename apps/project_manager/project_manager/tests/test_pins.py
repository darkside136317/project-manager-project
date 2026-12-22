"""M13 U3: projects pinned to the sidebar, kept per person on the server (PM Notification Preference.pinned_projects).

* A person pins a project they may read, at most PIN_LIMIT; unpinning makes room again.
* Pinning a project one may not read is refused; a pin of a project one can no longer read is not listed and frees
  its place.
* The first pin creates the person's preference row without touching their notices (email and digests stay on).
* The pins come with the boot data and the project overview says whether it is pinned.

Run: bench --site <site> run-tests --app project_manager --module project_manager.tests.test_pins
"""

import frappe

from project_manager.project_manager import constants as C
from project_manager.project_manager.api import boot
from project_manager.project_manager.services import alerts, projects
from project_manager.tests.helpers import TAG, PMTestCase, add_member, make_project, make_user

PERSON = f"pin.staff.{TAG}@example.com"


class TestPins(PMTestCase):
    def setUp(self):
        super().setUp()
        make_user(PERSON, [C.STAFF_ROLE])
        self.mine = [make_project(f"Ghim {i}") for i in range(projects.PIN_LIMIT + 1)]
        for project in self.mine:
            add_member(project, PERSON)
        self.other = make_project("Không phải của tôi")
        frappe.set_user(PERSON)

    def test_pin_list_and_unpin(self):
        first, second = self.mine[:2]
        self.assertEqual([row["name"] for row in projects.set_pin(first, 1)], [first])
        rows = projects.set_pin(second, 1)
        self.assertEqual([row["name"] for row in rows], [first, second])
        self.assertEqual(set(rows[0]), {"name", "project_name", "pm_code", "pm_health"})
        self.assertTrue(projects.overview(first)["pinned"])
        self.assertEqual([row["name"] for row in projects.set_pin(first, 0)], [second])
        self.assertFalse(projects.overview(first)["pinned"])
        self.assertEqual([row["name"] for row in projects.set_pin(second, 1)], [second])  # pinning twice: once

    def test_at_most_the_limit(self):
        for project in self.mine[:projects.PIN_LIMIT]:
            projects.set_pin(project, 1)
        with self.assertRaises(frappe.ValidationError):
            projects.set_pin(self.mine[-1], 1)
        projects.set_pin(self.mine[0], 0)
        self.assertEqual(len(projects.set_pin(self.mine[-1], 1)), projects.PIN_LIMIT)

    def test_only_projects_one_may_read(self):
        with self.assertRaises(frappe.PermissionError):
            projects.set_pin(self.other, 1)
        for project in self.mine[:projects.PIN_LIMIT]:
            projects.set_pin(project, 1)
        frappe.set_user("Administrator")
        frappe.db.delete("PM Project Member", {"project": self.mine[0], "user": PERSON})
        from project_manager.project_manager import policy
        policy.clear_cache()
        frappe.set_user(PERSON)
        listed = [row["name"] for row in projects.pinned()]
        self.assertNotIn(self.mine[0], listed)
        self.assertEqual(len(listed), projects.PIN_LIMIT - 1)
        self.assertIn(self.mine[-1], [row["name"] for row in projects.set_pin(self.mine[-1], 1)])  # the lost pin made room

    def test_first_pin_keeps_the_notices_on(self):
        self.assertFalse(frappe.db.exists("PM Notification Preference", PERSON))
        projects.set_pin(self.mine[0], 1)
        pref = alerts.preference(PERSON)
        self.assertEqual((pref.email, pref.digest_daily, pref.digest_weekly), (1, 1, 1))
        alerts.save_preference({"email": 0})
        self.assertEqual([row["name"] for row in projects.pinned()], [self.mine[0]])  # notices leave the pins alone

    def test_boot_carries_the_pins(self):
        projects.set_pin(self.mine[1], 1)
        self.assertEqual([row["name"] for row in boot.build_boot()["pinned"]], [self.mine[1]])
