"""Everything a site needs to work, created by code (after_install and after_migrate), never by hand.

Every `ensure_*` function is idempotent and never overwrites what an administrator changed afterwards (a built-in
permission group, project role or node type that exists is left alone).
"""

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields
from frappe.custom.doctype.property_setter.property_setter import make_property_setter
from frappe.utils import cint

from project_manager.project_manager import constants as C
from project_manager.project_manager import extensions

ERPNEXT_OVERDUE_JOB = "erpnext.projects.doctype.task.task.set_tasks_as_overdue"


def after_install():
    seed_all()


def after_migrate():
    seed_all()


def seed_all():
    ensure_roles()
    ensure_role_profiles()
    ensure_project_roles()
    ensure_node_types()
    ensure_delay_masters()
    ensure_form_packs()
    ensure_single_defaults("PM Settings")
    ensure_alert_rules()
    ensure_custom_fields()
    ensure_erpnext_permissions()
    ensure_task_indexes()
    ensure_task_paths()
    stop_erpnext_overdue_job()
    from project_manager.project_manager.policy import clear_cache
    from project_manager.project_manager.services import branding

    clear_cache()
    branding.apply_login()  # the company's name and logo on the sign-in page


def ensure_roles():
    for role in C.ASSIGNABLE_ROLES:
        if not frappe.db.exists("Role", role):
            frappe.get_doc({"doctype": "Role", "role_name": role, "desk_access": 1}).insert(ignore_permissions=True)


def ensure_role_profiles():
    for role, info in C.ROLE_INFO.items():
        if frappe.db.exists("PM Role Profile", role):
            continue
        frappe.get_doc({
            "doctype": "PM Role Profile", "role": role, "label": info["label"], "group_label": info["group"],
            "description": info["description"], "is_builtin": 1,
            "capabilities": [{"capability": code} for code in extensions.builtin_capabilities().get(role, ())],
        }).insert(ignore_permissions=True)


def ensure_project_roles():
    for spec in C.DEFAULT_PROJECT_ROLES:
        if frappe.db.exists("PM Project Role", spec["role_name"]):
            continue
        frappe.get_doc({
            "doctype": "PM Project Role", "role_name": spec["role_name"], "task_visibility": spec["task_visibility"],
            "is_builtin": 1, "capabilities": [{"capability": code} for code in spec["capabilities"]],
            "required_roles": [{"role": role} for role in spec.get("required_roles", ()) if frappe.db.exists("Role", role)],
        }).insert(ignore_permissions=True)


def ensure_node_types():
    for spec in C.DEFAULT_NODE_TYPES:
        if frappe.db.exists("PM Node Type", spec["node_type"]):
            if spec.get("is_milestone"):  # a site from before M4
                frappe.db.set_value("PM Node Type", spec["node_type"], "is_milestone", 1, update_modified=False)
            continue
        frappe.get_doc({"doctype": "PM Node Type", "is_builtin": 1, **spec}).insert(ignore_permissions=True)


def ensure_delay_masters():
    for doctype, field, values in (("PM Delay Reason", "reason", C.DEFAULT_DELAY_REASONS),
                                   ("PM Delay Source", "source", C.DEFAULT_DELAY_SOURCES)):
        for order, value in enumerate(values, 1):
            if not frappe.db.exists(doctype, value):
                frappe.get_doc({"doctype": doctype, field: value, "sort_order": order * 10, "is_builtin": 1}).insert(
                    ignore_permissions=True)


def ensure_alert_rules():
    """The rule types of the core and of the installed layers (a choice of PM Alert Rule.rule_type), and the default
    rules, created once by name: administrators change them afterwards."""
    from frappe.custom.doctype.property_setter.property_setter import make_property_setter

    from project_manager.project_manager.services import alerts

    options = "\n".join(alerts.types())
    field = frappe.get_meta("PM Alert Rule").get_field("rule_type")
    if field and field.options != options:
        make_property_setter("PM Alert Rule", "rule_type", "options", options, "Text", validate_fields_for_doctype=False)
    for rule in C.DEFAULT_ALERT_RULES + [r for path in frappe.get_hooks("pm_alert_rules") or []
                                          for r in frappe.get_attr(path)()]:
        if frappe.db.exists("PM Alert Rule", rule["rule_name"]):
            continue
        frappe.get_doc({"doctype": "PM Alert Rule", "is_active": 1, "is_builtin": 1, **rule}).insert(ignore_permissions=True)


def ensure_form_packs():
    """The ready-made forms: the core's general ones, and those of any installed layer (hook `pm_form_packs`)."""
    from project_manager.project_manager.services import form_templates
    from project_manager.project_manager.setup.form_pack import GENERAL_FORMS

    form_templates.install_pack(GENERAL_FORMS)
    for path in frappe.get_hooks("pm_form_packs"):
        form_templates.install_pack(frappe.get_attr(path)())


def ensure_single_defaults(doctype: str, overrides: dict | None = None):
    """Store the default of every field of a Single that has no saved value yet (a Single read before it was saved
    gives 0/empty, not the defaults of its definition)."""
    meta = frappe.get_meta(doctype)
    for df in meta.fields:
        default = (overrides or {}).get(df.fieldname, df.default)
        if default in (None, "") or df.fieldtype in ("Section Break", "Column Break", "Tab Break", "Table"):
            continue
        # get_single_value of an unsaved Check is 0, not None: look for the stored row itself
        stored = frappe.db.sql("select 1 from `tabSingles` where doctype = %s and field = %s", (doctype, df.fieldname))
        if not stored:
            frappe.db.set_single_value(doctype, df.fieldname, default)


CUSTOM_FIELDS = {
    "Project": [
        {"fieldname": "pm_section", "fieldtype": "Section Break", "label": "Quản lý dự án", "insert_after": "project_name"},
        {"fieldname": "pm_code", "fieldtype": "Data", "label": "Mã dự án", "insert_after": "pm_section",
         "in_standard_filter": 1, "search_index": 1},
        {"fieldname": "pm_state", "fieldtype": "Select", "label": "Tình trạng",
         "options": "Chuẩn bị\nĐang thực hiện\nTạm dừng\nĐóng\nHủy", "default": "Chuẩn bị", "insert_after": "pm_code",
         "in_list_view": 1, "in_standard_filter": 1},
        {"fieldname": "pm_column", "fieldtype": "Column Break", "insert_after": "pm_state"},
        {"fieldname": "pm_manager", "fieldtype": "Link", "options": "User", "label": "Quản lý dự án",
         "insert_after": "pm_column"},
        {"fieldname": "pm_rollup_method", "fieldtype": "Select", "label": "Cách tính tiến độ",
         "options": "\n".join(C.ROLLUP_METHODS), "default": C.ROLLUP_DURATION, "insert_after": "pm_manager"},
        {"fieldname": "pm_is_template", "fieldtype": "Check", "label": "Là dự án mẫu", "insert_after": "pm_rollup_method",
         "in_standard_filter": 1},
        {"fieldname": "pm_holiday_list", "fieldtype": "Link", "options": "Holiday List", "label": "Lịch nghỉ của dự án",
         "description": "Để trống thì dùng lịch nghỉ của công ty.", "insert_after": "pm_is_template"},
        {"fieldname": "pm_schedule_column", "fieldtype": "Column Break", "insert_after": "pm_holiday_list"},
        {"fieldname": "pm_primary_baseline", "fieldtype": "Link", "options": "PM Baseline", "label": "Baseline chính",
         "read_only": 1, "insert_after": "pm_schedule_column", "no_copy": 1},
        {"fieldname": "pm_plan_end", "fieldtype": "Date", "label": "Kế hoạch kết thúc", "read_only": 1,
         "insert_after": "pm_primary_baseline", "no_copy": 1},
        {"fieldname": "pm_forecast_end", "fieldtype": "Date", "label": "Dự báo kết thúc", "read_only": 1,
         "insert_after": "pm_plan_end", "no_copy": 1},
        {"fieldname": "pm_spi", "fieldtype": "Float", "label": "SPI", "read_only": 1, "insert_after": "pm_forecast_end", "no_copy": 1},
        {"fieldname": "pm_health", "fieldtype": "Select", "options": "\nXanh\nVàng\nĐỏ", "label": "Sức khỏe",
         "read_only": 1, "insert_after": "pm_spi", "no_copy": 1, "in_list_view": 1, "in_standard_filter": 1},
        {"fieldname": "pm_health_reason", "fieldtype": "Small Text", "label": "Vì sao", "read_only": 1,
         "insert_after": "pm_health", "no_copy": 1},
        {"fieldname": "pm_health_candidate", "fieldtype": "Data", "label": "Sức khỏe đang chờ ổn định", "read_only": 1,
         "hidden": 1, "insert_after": "pm_health_reason", "no_copy": 1},
        {"fieldname": "pm_health_since", "fieldtype": "Date", "label": "Ổn định từ", "read_only": 1, "hidden": 1,
         "insert_after": "pm_health_candidate", "no_copy": 1},
        {"fieldname": "pm_current_phase", "fieldtype": "Link", "options": "Task", "label": "Giai đoạn hiện tại",
         "read_only": 1, "insert_after": "pm_health_since", "no_copy": 1},
    ],
    "Task": [
        {"fieldname": "pm_node_type", "fieldtype": "Link", "options": "PM Node Type", "label": "Loại nút",
         "insert_after": "parent_task"},
        {"fieldname": "pm_wbs_code", "fieldtype": "Data", "label": "Mã WBS", "read_only": 1, "insert_after": "pm_node_type",
         "in_list_view": 1},
        {"fieldname": "pm_path", "fieldtype": "Data", "label": "Đường dẫn cây", "read_only": 1, "hidden": 1,
         "insert_after": "pm_wbs_code", "no_copy": 1},
        {"fieldname": "pm_sort", "fieldtype": "Int", "label": "Thứ tự", "read_only": 1, "hidden": 1,
         "insert_after": "pm_path", "no_copy": 1},
        {"fieldname": "pm_level", "fieldtype": "Int", "label": "Cấp", "read_only": 1, "hidden": 1,
         "insert_after": "pm_sort", "no_copy": 1},
        {"fieldname": "pm_responsibility_section", "fieldtype": "Section Break", "label": "Trách nhiệm",
         "insert_after": "pm_level"},
        {"fieldname": "pm_accountable", "fieldtype": "Link", "options": "User", "label": "Người chịu trách nhiệm chính",
         "read_only": 1, "insert_after": "pm_responsibility_section", "in_standard_filter": 1, "no_copy": 1},
        {"fieldname": "pm_reviewer", "fieldtype": "Link", "options": "User", "label": "Người duyệt", "read_only": 1,
         "insert_after": "pm_accountable", "no_copy": 1},
        {"fieldname": "pm_responsibility_column", "fieldtype": "Column Break", "insert_after": "pm_reviewer"},
        {"fieldname": "pm_is_overdue", "fieldtype": "Check", "label": "Đang trễ hạn", "read_only": 1,
         "insert_after": "pm_responsibility_column", "no_copy": 1},
        {"fieldname": "pm_delay_days", "fieldtype": "Int", "label": "Số ngày trễ", "read_only": 1,
         "insert_after": "pm_is_overdue", "no_copy": 1},
        {"fieldname": "pm_delay_reason", "fieldtype": "Link", "options": "PM Delay Reason", "label": "Lý do chậm",
         "insert_after": "pm_delay_days", "no_copy": 1},
        {"fieldname": "pm_delay_source", "fieldtype": "Link", "options": "PM Delay Source", "label": "Khâu gây chậm",
         "insert_after": "pm_delay_reason", "no_copy": 1},
        {"fieldname": "pm_delay_note", "fieldtype": "Small Text", "label": "Giải trình chậm",
         "insert_after": "pm_delay_source", "no_copy": 1},
        {"fieldname": "pm_rollup_weight", "fieldtype": "Float", "label": "Trọng số tính tiến độ", "read_only": 1,
         "hidden": 1, "insert_after": "pm_delay_note", "no_copy": 1},
        {"fieldname": "pm_last_progress_on", "fieldtype": "Datetime", "label": "Cập nhật tiến độ lần cuối",
         "read_only": 1, "insert_after": "pm_rollup_weight", "no_copy": 1},
        {"fieldname": "pm_schedule_section", "fieldtype": "Section Break", "label": "Lịch trình", "insert_after": "pm_last_progress_on"},
        {"fieldname": "pm_is_critical", "fieldtype": "Check", "label": "Trên đường găng", "read_only": 1,
         "insert_after": "pm_schedule_section", "no_copy": 1},
        {"fieldname": "pm_total_float", "fieldtype": "Int", "label": "Thời gian dự trữ (ngày làm việc)", "read_only": 1,
         "insert_after": "pm_is_critical", "no_copy": 1},
        {"fieldname": "pm_conflict_days", "fieldtype": "Int", "label": "Bắt đầu sớm hơn phụ thuộc cho phép (ngày)", "read_only": 1,
         "insert_after": "pm_total_float", "no_copy": 1},
        {"fieldname": "pm_forecast_end", "fieldtype": "Date", "label": "Dự báo kết thúc", "read_only": 1,
         "insert_after": "pm_conflict_days", "no_copy": 1},
        {"fieldname": "pm_spi", "fieldtype": "Float", "label": "SPI", "read_only": 1, "insert_after": "pm_forecast_end", "no_copy": 1},
        {"fieldname": "pm_health", "fieldtype": "Select", "options": "\nXanh\nVàng\nĐỏ", "label": "Sức khỏe",
         "read_only": 1, "insert_after": "pm_spi", "no_copy": 1, "in_standard_filter": 1},
        {"fieldname": "pm_health_reason", "fieldtype": "Small Text", "label": "Vì sao", "read_only": 1,
         "insert_after": "pm_health", "no_copy": 1},
        {"fieldname": "pm_forecast_slip", "fieldtype": "Int", "label": "Dự báo trễ (ngày làm việc)", "read_only": 1,
         "insert_after": "pm_health_reason", "no_copy": 1},
        {"fieldname": "pm_stalled", "fieldtype": "Check", "label": "Đình trệ", "read_only": 1,
         "insert_after": "pm_forecast_slip", "no_copy": 1},
        {"fieldname": "pm_health_candidate", "fieldtype": "Data", "label": "Sức khỏe đang chờ ổn định", "read_only": 1,
         "hidden": 1, "insert_after": "pm_stalled", "no_copy": 1},
        {"fieldname": "pm_health_since", "fieldtype": "Date", "label": "Ổn định từ", "read_only": 1, "hidden": 1,
         "insert_after": "pm_health_candidate", "no_copy": 1},
        {"fieldname": "pm_gate_mode", "fieldtype": "Select", "options": "Thủ công\nCần duyệt\nTự động",
         "label": "Chuyển giai đoạn", "insert_after": "pm_health_since",
         "description": "Với nhóm cấp cao nhất (giai đoạn): xong việc và đủ điều kiện thì chuyển sang giai đoạn sau."},
        {"fieldname": "pm_load_pct", "fieldtype": "Percent", "label": "Mức chiếm thời gian (%)", "insert_after": "pm_gate_state",
         "description": "Để trống (0) là 100%: người thực hiện làm việc này cả ngày. Việc giám sát, theo dõi: ví dụ 25%."},
        {"fieldname": "pm_gate_state", "fieldtype": "Select", "options": "\nChờ duyệt\nĐã chuyển", "label": "Trạng thái chuyển",
         "read_only": 1, "insert_after": "pm_gate_mode", "no_copy": 1},
    ],
}


# The project of a site store, a site location, a material request, an asset movement (STOCK_SCOPED). Stock Entry and
# the buying documents have ERPNext's own `project`.
STOCK_FIELDS = {
    "Warehouse": [{"fieldname": "pm_project", "fieldtype": "Link", "options": "Project", "label": "Dự án (kho công trường)",
                   "insert_after": "company"}],
    "Location": [{"fieldname": "pm_project", "fieldtype": "Link", "options": "Project", "label": "Dự án",
                  "insert_after": "location_name"}],
    "Material Request": [{"fieldname": "pm_project", "fieldtype": "Link", "options": "Project", "label": "Dự án",
                          "insert_after": "material_request_type", "in_standard_filter": 1},
                         {"fieldname": "pm_client_uuid", "fieldtype": "Data", "label": "Mã gửi từ máy", "read_only": 1,
                          "hidden": 1, "unique": 1, "no_copy": 1, "insert_after": "pm_project"}],
    "Asset Movement": [{"fieldname": "pm_project", "fieldtype": "Link", "options": "Project", "label": "Dự án",
                        "insert_after": "purpose"}],
}


def ensure_custom_fields():
    from project_manager.project_manager.services.projects import rollup_choices

    for field in CUSTOM_FIELDS["Project"]:
        if field["fieldname"] == "pm_rollup_method":  # the core's methods and those of the installed layers
            field["options"] = "\n".join(rollup_choices())
    create_custom_fields(CUSTOM_FIELDS, ignore_validate=True, update=True)
    create_custom_fields(STOCK_FIELDS, ignore_validate=True, update=True)
    # Progress roll-up is the app's (incremental, M2): ERPNext's own recount on every task save stays off.
    make_property_setter("Project", "percent_complete_method", "default", "Manual", "Text", validate_fields_for_doctype=False)


# The app's roles on ERPNext's Project and Task (copied next to ERPNext's own rules in Custom DocPerm). The project
# scope and the project roles narrow them further (permissions.py).
ERPNEXT_PERMISSIONS = {
    "Project": {
        C.ADMIN_ROLE: dict(read=1, write=1, create=1, delete=1, report=1, export=1, print=1, email=1, share=1),
        C.DIRECTOR_ROLE: dict(read=1, write=1, create=1, report=1, export=1, print=1),
        C.STAFF_ROLE: dict(read=1, write=1, create=1, report=1, print=1),
    },
    "Task": {
        C.ADMIN_ROLE: dict(read=1, write=1, create=1, delete=1, report=1, export=1, print=1, email=1, share=1),
        C.DIRECTOR_ROLE: dict(read=1, report=1, export=1, print=1),
        C.STAFF_ROLE: dict(read=1, write=1, create=1, delete=1, report=1, print=1),
    },
}


def ensure_erpnext_permissions():
    from frappe.permissions import setup_custom_perms

    from project_manager.project_manager.services import permission_matrix

    for doctype, roles in ERPNEXT_PERMISSIONS.items():
        missing = {role: flags for role, flags in roles.items()
                   if not frappe.db.exists("Custom DocPerm", {"parent": doctype, "role": role, "permlevel": 0})}
        if not missing:
            continue
        setup_custom_perms(doctype)
        permission_matrix._sanitise(doctype)
        for role, flags in missing.items():
            if not frappe.db.exists("Custom DocPerm", {"parent": doctype, "role": role, "permlevel": 0}):
                permission_matrix._insert(doctype, role, 0, **flags)
        permission_matrix.clear_now([doctype])


def ensure_task_indexes():
    frappe.db.add_index("Task", ["project", "pm_path"])
    frappe.db.add_index("Task", ["project", "parent_task"])
    frappe.db.add_index("Task", ["pm_accountable", "status"])
    frappe.db.add_index("Task", ["project", "status"])
    frappe.db.add_index("Task", ["pm_is_overdue", "project"])  # late work: the portfolio, the report, the alerts


def ensure_task_paths():
    """Tasks created before the app (or with validation skipped) get their place in the project's tree."""
    from project_manager.project_manager.services.wbs import rebuild

    projects = frappe.db.sql_list("select distinct project from `tabTask` where ifnull(pm_path, '') = '' and project is not null")
    for project in projects:
        rebuild(project)


def stop_erpnext_overdue_job():
    """ERPNext's daily job overwrites Task.status with "Overdue"; lateness is the app's own flag. A stopped job stays
    stopped across migrations (only frequency and cron are synced)."""
    name = frappe.db.get_value("Scheduled Job Type", {"method": ERPNEXT_OVERDUE_JOB}, ["name", "stopped"], as_dict=True)
    if name and not cint(name.stopped):
        frappe.db.set_value("Scheduled Job Type", name.name, "stopped", 1, update_modified=False)
