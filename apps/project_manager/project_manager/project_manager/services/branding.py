"""The company's brand (decision D22): name, logo, colour, app icon and print letterhead.

Everything is set in PM Settings ("Nhận diện thương hiệu", "Đầu trang in"); what is left empty comes from ERPNext's
default Company (name, logo, tax id, phone, email, main address). `brand()` puts the two together and is cached
until PM Settings or a Company is saved.

From the one brand colour, `palette()` works out what the design tokens need in both themes (hover, soft, the text
colour on it) so that text stays readable (WCAG AA, 4.5:1): a colour too light for white text is darkened, and the
dark theme gets a lighter shade. The same arithmetic runs in the browser for the live preview
(frontend/src/lib/brand.js): keep the two in step.
"""

import base64
import hashlib
import math
import mimetypes
import re

import frappe
from frappe import _

from project_manager.project_manager.services import icon_art

CACHE_KEY = "pm_brand"
DEFAULT_PRIMARY = "#1d4ed8"
HEX = re.compile(r"^#[0-9a-fA-F]{6}$")
PRINT_COMPANY = "Doanh nghiệp"
PRINT_STATE = "Cơ quan nhà nước (NĐ 30/2020)"
IMAGE_FIELDS = ("logo", "logo_dark", "app_icon")
ICON_FIELDS = {"192": "icon_192", "512": "icon_512", "maskable": "icon_maskable", "apple": "icon_apple"}
STATIC_ICONS = {"192": "/assets/project_manager/spa/icons/icon-192.png",
                "512": "/assets/project_manager/spa/icons/icon-512.png",
                "maskable": "/assets/project_manager/spa/icons/icon-maskable-512.png",
                "apple": "/assets/project_manager/spa/icons/apple-touch-icon.png"}
# surfaces of the design tokens (frontend/src/styles/tokens.css) the brand colour is read on
WHITE, BLACK = "#ffffff", "#000000"
DARK_SURFACE, DARK_BACKGROUND, DARK_INK = "#111a2b", "#0b1220", "#0b1220"
AA = 4.5
SOFT, DARK_SOFT = 0.92, 0.8  # how far the soft tint is from the colour, towards white / the dark surface
MAX_SHORT_NAME = 12
# words that open most company names and say nothing about which company it is (same list: lib/brand.js LEGAL)
LEGAL = {"tổng", "công", "ty", "tập", "đoàn", "cổ", "phần", "tnhh", "mtv", "một", "thành", "viên", "cp", "doanh",
         "nghiệp", "tư", "nhân", "dntn", "hợp", "tác", "xã", "htx", "jsc", "co.,", "ltd", "ltd."}


# --- colour arithmetic (same as frontend/src/lib/brand.js) ------------------------------------------------------------

def valid_hex(value) -> bool:
    return bool(value) and bool(HEX.match(str(value)))


def _rgb(value: str) -> tuple[int, int, int]:
    value = value.lstrip("#")
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def _hex(rgb) -> str:
    # halves round up, like Math.round in brand.js (Python's round() would round them to even)
    return "#" + "".join(f"{max(0, min(255, math.floor(c + 0.5))):02x}" for c in rgb)


def mix(a: str, b: str, amount: float) -> str:
    """`a` moved towards `b` by `amount` (0 = a, 1 = b), channel by channel."""
    return _hex(x + (y - x) * amount for x, y in zip(_rgb(a), _rgb(b)))


def luminance(value: str) -> float:
    channels = [c / 255 for c in _rgb(value)]
    r, g, b = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a: str, b: str) -> float:
    light, dark = sorted((luminance(a), luminance(b)), reverse=True)
    return (light + 0.05) / (dark + 0.05)


def _shift(colour: str, towards: str, ok) -> str:
    """The first shade from `colour` towards `towards` (steps of 4 %) for which ok(shade) holds."""
    for step in range(26):
        shade = mix(colour, towards, step * 0.04)
        if ok(shade):
            return shade
    return towards


def palette(colour: str) -> dict:
    """Token values for one brand colour, in the light and the dark theme. `adjusted`: the colour had to change.

    The colour is used as text on its own soft tint (the selected sidebar entry) and under white text (buttons):
    in the light theme it is darkened until both read at 4.5:1; in the dark theme lightened until it reads on the
    dark surfaces and on its own dark tint."""
    colour = colour.lower()
    primary = _shift(colour, BLACK, lambda c: contrast(WHITE, c) >= AA and contrast(c, mix(c, WHITE, SOFT)) >= AA)
    dark = _shift(colour, WHITE, lambda c: min(contrast(c, DARK_SURFACE), contrast(c, DARK_BACKGROUND),
                                               contrast(c, mix(c, DARK_SURFACE, DARK_SOFT))) >= AA)
    return {
        "light": {"primary": primary, "hover": mix(primary, BLACK, 0.15), "soft": mix(primary, WHITE, SOFT), "on": WHITE},
        "dark": {"primary": dark, "hover": mix(dark, WHITE, 0.2), "soft": mix(dark, DARK_SURFACE, DARK_SOFT),
                 "on": DARK_INK},
        "adjusted": primary != colour,
    }


def css(colour: str | None, accent: str | None = None) -> str:
    """The <style> body that puts the brand over the default tokens ("" for the defaults). Only checked hex values
    reach it, so nothing a user typed can become CSS."""
    rules = []
    if valid_hex(colour):
        p = palette(colour)
        light, dark = p["light"], p["dark"]
        rules.append(f":root{{--pm-primary:{light['primary']};--pm-primary-hover:{light['hover']};"
                     f"--pm-primary-soft:{light['soft']};--pm-on-primary:{light['on']};--pm-focus:{light['primary']}}}")
        rules.append(f'html[data-theme="dark"]{{--pm-primary:{dark["primary"]};--pm-primary-hover:{dark["hover"]};'
                     f'--pm-primary-soft:{dark["soft"]};--pm-on-primary:{dark["on"]};--pm-focus:{dark["primary"]}}}')
    if valid_hex(accent):
        rules.append(f":root{{--pm-accent:{accent.lower()};--pm-accent-soft:{mix(accent.lower(), WHITE, 0.9)}}}")
    return "".join(rules)


# --- the brand -------------------------------------------------------------------------------------------------------

def _company() -> dict:
    name = frappe.defaults.get_global_default("company")
    if not name or not frappe.db.exists("Company", name):
        return frappe._dict(name="")
    info = frappe.db.get_value("Company", name, ["company_name", "company_logo", "tax_id", "phone_no", "email"],
                              as_dict=True)
    info.name = name
    info.address = _company_address(name)
    return info


def _company_address(company: str) -> str:
    """The company's main address on one line ("" without one)."""
    from frappe.contacts.doctype.address.address import get_default_address

    address = get_default_address("Company", company)
    if not address:
        return ""
    parts = ("address_line1", "address_line2", "city", "county", "state")
    row = frappe.db.get_value("Address", address, list(parts), as_dict=True) or {}
    return ", ".join(row[k].strip() for k in parts if (row.get(k) or "").strip())


def short_name(name: str) -> str:
    """At most 12 characters for the icon on a phone: the name without its legal opening, cut at a word
    ("Công ty Cổ phần Xây dựng Hoa Sen" → "Xây dựng Hoa")."""
    words = name.split()
    first = next((i for i, word in enumerate(words) if word.lower() not in LEGAL), 0)  # all legal words: keep them
    words = words[first:]
    short = ""
    for word in words:
        candidate = f"{short} {word}".strip()
        if len(candidate) > MAX_SHORT_NAME:
            break
        short = candidate
    return short or (words[0][:MAX_SHORT_NAME] if words else "")


def _compute(s=None) -> dict:
    s = s or frappe.get_cached_doc("PM Settings")
    company = _company()
    name = (s.get("brand_name") or "").strip() or company.company_name or company.name or _("Quản lý dự án")
    colour = s.get("brand_color") if valid_hex(s.get("brand_color")) else None
    accent = s.get("accent_color") if valid_hex(s.get("accent_color")) else None
    icons = {kind: s.get(field) or STATIC_ICONS[kind] for kind, field in ICON_FIELDS.items()}
    return {
        "name": name,
        "short": (s.get("brand_short") or "").strip()[:MAX_SHORT_NAME] or short_name(name),
        "short_custom": bool((s.get("brand_short") or "").strip()),  # the monogram then comes from it (lib/brand.js)
        "logo": s.get("logo") or company.company_logo or "",
        "logo_dark": s.get("logo_dark") or "",
        "color": palette(colour)["light"]["primary"] if colour else DEFAULT_PRIMARY,
        "custom_color": bool(colour),
        "accent": accent or "",
        "css": css(colour, accent),
        "icons": icons,
        "login": bool(s.get("apply_login_branding")),
        "print": {
            "style": s.get("print_style") or PRINT_COMPANY,
            "name": name,
            "parent_org": (s.get("parent_org") or "").strip(),
            "place": (s.get("place_name") or "").strip(),
            "address": (s.get("address") or "").strip() or company.get("address") or "",
            "phone": (s.get("phone") or "").strip() or company.phone_no or "",
            "email": (s.get("email") or "").strip() or company.email or "",
            "tax_id": (s.get("tax_id") or "").strip() or company.tax_id or "",
        },
    }


def brand() -> dict:
    cached = frappe.cache.get_value(CACHE_KEY)
    if cached:
        return cached
    value = _compute()
    frappe.cache.set_value(CACHE_KEY, value)
    return value


def clear_cache(*_args, **_kwargs) -> None:
    frappe.cache.delete_value(CACHE_KEY)


def public() -> dict:
    """What the app shell needs (boot data, the page): no print details."""
    b = brand()
    keys = ("name", "short", "short_custom", "logo", "logo_dark", "color", "custom_color", "accent", "css", "icons")
    return {k: b[k] for k in keys}


def manifest() -> dict:
    b = brand()
    icons = b["icons"]
    return {
        "name": b["name"], "short_name": b["short"],
        "description": _("Giao việc, tiến độ, trao đổi và ảnh hiện trường theo từng công việc"),
        "lang": "vi", "start_url": "/pm/", "scope": "/pm", "display": "standalone",
        "background_color": WHITE, "theme_color": b["color"],
        "icons": [
            {"src": icons["192"], "sizes": "192x192", "type": "image/png"},
            {"src": icons["512"], "sizes": "512x512", "type": "image/png"},
            {"src": icons["maskable"], "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
        ],
    }


# --- print letterhead ------------------------------------------------------------------------------------------------

def file_bytes(name: str) -> bytes:
    """The bytes of a File. Plain get_content() tries to decode every file as text (windows-1250/1252 included), so
    a small picture or PDF can come back as a wrongly decoded string."""
    return frappe.get_doc("File", name).get_content(encodings=())


def _data_uri(url: str) -> str:
    """A public image as a data: URI, so the PDF renderer needs no web request ("" when missing)."""
    if not url or not url.startswith("/files/"):
        return ""
    name = frappe.db.get_value("File", {"file_url": url, "is_private": 0}, "name")
    if not name:
        return ""
    try:
        content = file_bytes(name)
    except (OSError, frappe.DoesNotExistError):
        return ""
    kind = mimetypes.guess_type(url)[0] or "image/png"
    return f"data:{kind};base64,{base64.b64encode(content).decode()}"


def print_header(day=None) -> dict:
    """What templates/pm_print_header.html needs: the brand's print details, the logo inline and the date parts
    (NĐ 30/2020: a day below 10 and the months 1 and 2 take a leading zero)."""
    day = frappe.utils.getdate(day)
    b = brand()
    return {**b["print"], "state": b["print"]["style"] == PRINT_STATE, "logo": _data_uri(b["logo"]), "color": b["color"],
            "day": f"{day.day:02d}", "month": f"{day.month:02d}" if day.month < 3 else str(day.month),
            "year": str(day.year)}


# --- PM Settings: checks, icons, the login page ---------------------------------------------------------------------

def validate_settings(doc) -> None:
    for field in ("brand_color", "accent_color"):
        value = (doc.get(field) or "").strip()
        if value and not valid_hex(value):
            frappe.throw(_("Màu phải có dạng #RRGGBB, ví dụ #1d4ed8"))
        doc.set(field, value.lower() or None)
    for field in IMAGE_FIELDS:
        url = doc.get(field)
        if url and not frappe.db.exists("File", {"file_url": url, "is_private": 0}):
            frappe.throw(_("Ảnh {0} phải là tệp đã tải lên hệ thống").format(doc.meta.get_label(field)))
    if len((doc.get("brand_short") or "").strip()) > MAX_SHORT_NAME:
        frappe.throw(_("Tên ngắn tối đa {0} ký tự").format(MAX_SHORT_NAME))


def _save_icon(kind: str, content: bytes) -> str:
    digest = hashlib.sha256(content).hexdigest()[:10]
    file = frappe.get_doc({"doctype": "File", "file_name": f"pm-icon-{kind}-{digest}.png", "content": content,
                           "is_private": 0, "attached_to_doctype": "PM Settings", "attached_to_name": "PM Settings",
                           "attached_to_field": ICON_FIELDS[kind]})
    file.insert(ignore_permissions=True)
    return file.file_url


def make_icons(doc) -> None:
    """Draw the app icons for the current brand (the company's picture, else the default drawing in the brand colour)
    and keep their URLs in PM Settings; the default files when there is no brand at all."""
    old = frappe.get_all("File", filters={"attached_to_doctype": "PM Settings", "attached_to_name": "PM Settings",
                                          "attached_to_field": ["in", list(ICON_FIELDS.values())]}, pluck="name")
    colour = doc.get("brand_color") if valid_hex(doc.get("brand_color")) else None
    values = dict.fromkeys(ICON_FIELDS.values())
    if doc.get("app_icon") or colour:
        p = palette(colour or DEFAULT_PRIMARY)["light"]
        source = None
        if doc.get("app_icon"):
            from PIL import Image
            import io

            source = Image.open(io.BytesIO(file_bytes(frappe.db.get_value("File", {"file_url": doc.app_icon}, "name"))))
        for kind, field in ICON_FIELDS.items():
            image = (icon_art.fitted_icon(source, kind, p["primary"] if kind == "maskable" else WHITE) if source
                     else icon_art.default_icon(kind, p["primary"], p["on"], doc.get("accent_color")))
            values[field] = _save_icon(kind, icon_art.png(image))
    # written beside the save that is running, without touching `modified` (the form's next save would be refused)
    frappe.db.set_single_value("PM Settings", values, update_modified=False)
    doc.update(values)
    for name in old:
        frappe.delete_doc("File", name, ignore_permissions=True, force=True)


def icons_need_update(doc) -> bool:
    before = doc.get_doc_before_save()
    if not before:
        return True
    return any(doc.get(f) != before.get(f) for f in ("brand_color", "accent_color", "app_icon"))


def _login_values(b: dict) -> dict:
    # without a logo, the app icon (not Frappe's or ERPNext's logo)
    return {"app_logo": b["logo"] or b["icons"]["512"], "app_name": b["name"], "favicon": b["icons"]["192"]}


def _set_website(changed: dict) -> None:
    if not changed:
        return
    website = frappe.get_single("Website Settings")
    for key, value in changed.items():
        website.set(key, value)
    website.flags.ignore_permissions = True
    website.save()


def apply_login() -> None:
    """Put the brand on the sign-in page when apply_login_branding is on (also after every migrate: setup/install)."""
    if not frappe.db.get_single_value("PM Settings", "apply_login_branding"):
        return
    clear_cache()
    website = frappe.get_single("Website Settings")
    _set_website({k: v for k, v in _login_values(brand()).items() if website.get(k) != v})


def sync_login(doc) -> None:
    """The sign-in page (Frappe's /login) shows the logo and the name through Website Settings. Applied while
    apply_login_branding is on; turning it off clears only the values this app had put there."""
    before = doc.get_doc_before_save()
    if doc.get("apply_login_branding"):
        apply_login()
    elif before and before.get("apply_login_branding"):
        website = frappe.get_single("Website Settings")
        previous = _login_values(_compute(before))
        _set_website({k: None for k, v in previous.items() if v and website.get(k) == v})


def drop_unused_images(doc) -> None:
    """Pictures uploaded for a logo or icon field (api.crud.upload_image) that the saved settings no longer use: a
    replaced logo, or one uploaded and never saved."""
    for field in IMAGE_FIELDS:
        unused = frappe.get_all("File", pluck="name", filters={
            "attached_to_doctype": "PM Settings", "attached_to_name": "PM Settings", "attached_to_field": field,
            "file_url": ["!=", doc.get(field) or ""]})
        for name in unused:
            frappe.delete_doc("File", name, ignore_permissions=True, force=True)


def on_settings_update(doc) -> None:
    drop_unused_images(doc)
    if icons_need_update(doc):
        make_icons(doc)
    clear_cache()
    frappe.clear_document_cache("PM Settings", "PM Settings")
    sync_login(doc)
    clear_cache()
