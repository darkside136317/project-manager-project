"""The home page and the "Chờ tôi duyệt" box (M13 U5). The rules live in services/home.py and services/approvals.py."""

import frappe

from project_manager.project_manager.services import approvals as approvals_service
from project_manager.project_manager.services import home as home_service
from project_manager.project_manager.services.ui import assert_staff


@frappe.whitelist()
def home():
    assert_staff()
    return home_service.home()


@frappe.whitelist()
def approvals():
    """Everything waiting for the caller's decision, by kind; each entry links to the screen that decides it."""
    assert_staff()
    return approvals_service.waiting(frappe.session.user)
