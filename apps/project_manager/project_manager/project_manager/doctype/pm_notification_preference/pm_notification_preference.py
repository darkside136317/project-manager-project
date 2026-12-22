from frappe.model.document import Document


class PMNotificationPreference(Document):
    """A person's own choices: notices (services/alerts.py: email, quiet hours, digests, muted alert types) and the
    projects pinned to the sidebar (services/projects.py: pinned, set_pin)."""
