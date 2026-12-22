"""M13 U2: the company's brand (services/branding.py), the page and manifest that carry it, the image upload of the
settings screen and the print letterhead in both styles."""

import base64
import io
import json
import random
import unittest
from types import SimpleNamespace
from unittest.mock import patch

import frappe
from PIL import Image
from werkzeug.datastructures import FileStorage

from project_manager.project_manager import constants as C
from project_manager.project_manager.api import boot as boot_api
from project_manager.project_manager.api import crud
from project_manager.project_manager.services import branding, form_output
from project_manager.project_manager.services.reports import output
from project_manager.tests.helpers import TAG, PMTestCase, drop_user, make_user
from project_manager.www import pm

# The same colours and values as frontend/tests/brand.test.js: the server and the browser must agree.
REFERENCE = {
    "#1d4ed8": ({"primary": "#1d4ed8", "hover": "#1942b8", "soft": "#edf1fc", "on": "#ffffff"},
                {"primary": "#809ce9", "hover": "#99b0ed", "soft": "#273451", "on": "#0b1220"}, False),
    "#f59e0b": ({"primary": "#935f07", "hover": "#7d5106", "soft": "#f6f2eb", "on": "#ffffff"},
                {"primary": "#f59e0b", "hover": "#f7b13c", "soft": "#3f3425", "on": "#0b1220"}, True),
    "#e11d48": ({"primary": "#cf1b42", "hover": "#b01738", "soft": "#fbedf0", "on": "#ffffff"},
                {"primary": "#ed7791", "hover": "#f192a7", "soft": "#3d2d3f", "on": "#0b1220"}, True),
    "#ffffff": ({"primary": "#707070", "hover": "#5f5f5f", "soft": "#f4f4f4", "on": "#ffffff"},
                {"primary": "#ffffff", "hover": "#ffffff", "soft": "#414855", "on": "#0b1220"}, True),
}
BRAND_FIELDS = ("brand_name", "brand_short", "brand_color", "accent_color", "logo", "logo_dark", "app_icon",
                "parent_org", "place_name", "address", "phone", "email", "tax_id")
STATE = branding.PRINT_STATE


def picture(kind="PNG", size=(64, 32)) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", size, (15, 118, 110)).save(out, format=kind)
    return out.getvalue()


class TestPalette(unittest.TestCase):
    def test_reference_colours(self):
        for colour, (light, dark, adjusted) in REFERENCE.items():
            self.assertEqual(branding.palette(colour), {"light": light, "dark": dark, "adjusted": adjusted}, colour)

    def test_text_stays_readable_whatever_the_colour(self):
        rng = random.Random(13)
        colours = ["#000000", "#ffffff", "#ffff00", "#00ffff", "#808080"]
        colours += ["#" + "".join(f"{rng.randrange(256):02x}" for _ in range(3)) for _ in range(300)]
        aa = branding.AA
        for colour in colours:
            p = branding.palette(colour)
            light, dark = p["light"], p["dark"]
            self.assertGreaterEqual(branding.contrast(light["on"], light["primary"]), aa, colour)
            self.assertGreaterEqual(branding.contrast(light["primary"], light["soft"]), aa, colour)
            self.assertGreaterEqual(branding.contrast(light["primary"], "#ffffff"), aa, colour)
            for surface in (branding.DARK_SURFACE, branding.DARK_BACKGROUND, dark["soft"]):
                self.assertGreaterEqual(branding.contrast(dark["primary"], surface), aa, colour)
            self.assertGreaterEqual(branding.contrast(dark["on"], dark["primary"]), aa, colour)

    def test_css_only_from_checked_colours(self):
        self.assertEqual(branding.css("red;}body{display:none", "url(x)"), "")
        self.assertEqual(branding.css(None, None), "")
        text = branding.css("#0F766E", "#16a34a")
        self.assertTrue(text.startswith(":root{--pm-primary:#0f766e;"))
        self.assertIn('html[data-theme="dark"]{--pm-primary:', text)
        self.assertIn("--pm-accent:#16a34a", text)
        self.assertNotIn("--pm-primary", branding.css(None, "#16a34a"))

    def test_short_name_drops_the_legal_opening(self):
        self.assertEqual(branding.short_name("Công ty Cổ phần Xây dựng Hoa Sen"), "Xây dựng Hoa")
        self.assertEqual(branding.short_name("Công ty TNHH Một thành viên Hoa Sen"), "Hoa Sen")
        self.assertEqual(branding.short_name("Sở Xây dựng"), "Sở Xây dựng")
        self.assertEqual(branding.short_name("Supercalifragilistic"), "Supercalifra")
        self.assertEqual(branding.short_name("Công ty"), "Công ty")


class BrandCase(PMTestCase):
    def setUp(self):
        super().setUp()
        # the icons drawn for the site's own brand go too (a site with a brand colour, as the demo sets, has them)
        values = dict.fromkeys((*BRAND_FIELDS, *branding.ICON_FIELDS.values()))
        values.update({"apply_login_branding": 0, "print_style": branding.PRINT_COMPANY})
        self.files_before = set(self.settings_files())
        frappe.db.set_single_value("PM Settings", values, update_modified=False)
        branding.clear_cache()
        self.addCleanup(branding.clear_cache)

    def tearDown(self):
        # files the test wrote (icons, uploads) leave the disk with their File rows, before the rollback; the site's
        # own logo and icons stay
        frappe.set_user("Administrator")
        for name in set(self.settings_files()) - self.files_before:
            frappe.delete_doc("File", name, ignore_permissions=True, force=True)
        super().tearDown()

    @staticmethod
    def settings_files():
        return frappe.get_all("File", filters={"attached_to_doctype": "PM Settings"}, pluck="name")

    def save(self, **values):
        settings = frappe.get_doc("PM Settings")
        settings.update(values)
        settings.save(ignore_permissions=True)
        return frappe.get_doc("PM Settings")

    def upload(self, content, filename="logo.png", fieldname="logo"):
        request = SimpleNamespace(files={"file": FileStorage(stream=io.BytesIO(content), filename=filename)})
        with patch.object(frappe.local, "request", request, create=True):
            return crud.upload_image("PM Settings", "PM Settings", fieldname)


class TestBrand(BrandCase):
    def test_gaps_come_from_the_company(self):
        company = frappe.defaults.get_global_default("company")
        frappe.db.set_value("Company", company, {"phone_no": "0274 1111", "email": "lienhe@example.com",
                                                 "tax_id": "3700000001"}, update_modified=False)
        branding.clear_cache()
        b = branding.brand()
        self.assertEqual(b["name"], frappe.db.get_value("Company", company, "company_name"))
        self.assertEqual(b["short"], branding.short_name(b["name"]))
        self.assertEqual((b["color"], b["css"], b["custom_color"]), (branding.DEFAULT_PRIMARY, "", False))
        self.assertEqual(b["icons"]["192"], branding.STATIC_ICONS["192"])
        unit = output.unit_header()
        self.assertEqual((unit["phone"], unit["email"], unit["tax_id"]), ("0274 1111", "lienhe@example.com", "3700000001"))
        self.assertNotEqual(unit["address"], "lienhe@example.com")  # the email used to land in the address

    def test_address_comes_from_the_company_main_address(self):
        company = frappe.defaults.get_global_default("company")
        branding.brand()  # cached: saving the address must clear it (doc_events)
        frappe.get_doc({"doctype": "Address", "address_title": f"Trụ sở {TAG}", "address_type": "Office",
                        "address_line1": "Số 9 Lê Lợi", "city": "Thủ Dầu Một", "country": "Vietnam",
                        "is_primary_address": 1, "links": [{"link_doctype": "Company", "link_name": company}],
                        }).insert(ignore_permissions=True)
        self.assertEqual(branding.brand()["print"]["address"], "Số 9 Lê Lợi, Thủ Dầu Một")
        self.save(address="Số 1 Đại lộ Bình Dương")  # the settings win
        self.assertEqual(output.unit_header()["address"], "Số 1 Đại lộ Bình Dương")

    def test_settings_win_and_the_cache_follows_a_save(self):
        self.assertNotEqual(branding.brand()["name"], f"Hoa Sen {TAG}")  # cached before the save
        saved = self.save(brand_name=f"Hoa Sen {TAG}", brand_short="Hoa Sen", brand_color="#0F766E", phone="0909")
        self.assertEqual(saved.brand_color, "#0f766e")
        b = branding.brand()
        self.assertEqual((b["name"], b["short"], b["custom_color"]), (f"Hoa Sen {TAG}", "Hoa Sen", True))
        self.assertEqual(b["color"], branding.palette("#0f766e")["light"]["primary"])
        self.assertEqual(b["css"], branding.css("#0f766e", None))
        self.assertEqual(output.unit_header()["phone"], "0909")

    def test_bad_values_are_refused(self):
        for values in ({"brand_color": "teal"}, {"accent_color": "#12345"}, {"brand_short": "Mười ba ký tự!"},
                       {"logo": "/files/khong-co.png"}, {"logo": "https://example.com/logo.png"}):
            with self.assertRaises(frappe.ValidationError, msg=values):
                self.save(**values)

    def test_icons_follow_the_brand(self):
        saved = self.save(brand_color="#0f766e")
        urls = {kind: saved.get(field) for kind, field in branding.ICON_FIELDS.items()}
        self.assertTrue(all(url and url.startswith("/files/pm-icon-") for url in urls.values()), urls)
        self.assertEqual(branding.brand()["icons"], urls)
        sizes = {kind: Image.open(io.BytesIO(branding.file_bytes(frappe.db.get_value("File", {"file_url": url}))))
                 .size
                 for kind, url in urls.items()}
        self.assertEqual(sizes, {"192": (192, 192), "512": (512, 512), "maskable": (512, 512), "apple": (180, 180)})
        # the company's own icon replaces the drawing; no brand at all brings the default files back
        own = self.upload(picture(size=(600, 600)), "icon.png", "app_icon")["file_url"]
        saved = self.save(app_icon=own)
        self.assertNotEqual(saved.icon_192, urls["192"])
        saved = self.save(app_icon=None, brand_color=None)
        self.assertEqual(saved.icon_192, None)
        self.assertEqual(branding.brand()["icons"], branding.STATIC_ICONS)
        self.assertFalse(frappe.db.exists("File", {"file_url": ["like", "/files/pm-icon-%"],
                                                  "attached_to_doctype": "PM Settings"}))

    def test_company_and_address_changes_clear_the_cache(self):
        events = frappe.get_hooks("doc_events")
        for doctype in ("Company", "Address"):
            self.assertIn("project_manager.project_manager.services.branding.clear_cache",
                          events[doctype]["on_update"])

    def test_sign_in_page_takes_the_brand_and_gives_it_back(self):
        self.save(brand_name=f"Hoa Sen {TAG}", apply_login_branding=1)
        website = frappe.get_single("Website Settings")
        self.assertEqual((website.app_name, website.app_logo, website.favicon),
                         (f"Hoa Sen {TAG}", branding.STATIC_ICONS["512"], branding.STATIC_ICONS["192"]))
        self.save(apply_login_branding=0)  # only what the brand had put there goes
        website = frappe.get_single("Website Settings")
        self.assertEqual((website.app_name or None, website.app_logo or None, website.favicon or None), (None, None, None))
        self.save(apply_login_branding=1)
        frappe.db.set_single_value("Website Settings", "app_name", "Tên do quản trị đặt")  # changed by hand since
        self.save(apply_login_branding=0)
        website = frappe.get_single("Website Settings")
        self.assertEqual((website.app_name, website.app_logo or None), ("Tên do quản trị đặt", None))


class TestBrandOnThePage(BrandCase):
    def test_page_paints_the_brand_before_the_app_starts(self):
        self.save(brand_name=f"Hoa Sen {TAG}", brand_color="#0f766e")
        context = pm.get_context(frappe._dict())
        self.assertEqual(context.title, f"Hoa Sen {TAG}")
        self.assertEqual(context.brand_css, branding.css("#0f766e", None))
        html = frappe.render_template("www/pm.html", context)
        self.assertIn(f'<style id="pm-brand">{context.brand_css}</style>', html)
        self.assertIn(f'<meta name="theme-color" content="{branding.palette("#0f766e")["light"]["primary"]}">', html)
        self.assertIn("/api/method/project_manager.project_manager.api.boot.manifest", html)
        self.assertEqual(json.loads(context.boot_json)["brand"]["name"], f"Hoa Sen {TAG}")

    def test_default_page_has_no_brand_style(self):
        context = pm.get_context(frappe._dict())
        self.assertNotIn("pm-brand", frappe.render_template("www/pm.html", context))

    def test_manifest_in_the_company_name_for_anyone(self):
        self.save(brand_name=f"Hoa Sen {TAG}", brand_short="Hoa Sen", brand_color="#0f766e")
        self.assertIn(boot_api.manifest, frappe.guest_methods)
        frappe.set_user("Guest")
        response = boot_api.manifest()
        self.assertEqual(response.mimetype, "application/manifest+json")
        data = json.loads(response.get_data(as_text=True))
        self.assertEqual((data["name"], data["short_name"], data["start_url"]), (f"Hoa Sen {TAG}", "Hoa Sen", "/pm/"))
        self.assertEqual(data["theme_color"], branding.palette("#0f766e")["light"]["primary"])
        self.assertEqual([i["sizes"] for i in data["icons"]], ["192x192", "512x512", "512x512"])
        self.assertTrue(all(i["src"].startswith("/files/pm-icon-") for i in data["icons"]))

    def test_brand_endpoint_for_staff_only(self):
        self.assertEqual(boot_api.brand()["name"], branding.brand()["name"])
        outsider = make_user(f"brand-outsider-{TAG}@example.com")
        self.addCleanup(drop_user, outsider)
        frappe.set_user(outsider)
        with self.assertRaises(frappe.PermissionError):
            boot_api.brand()


class TestImageUpload(BrandCase):
    def test_upload_of_a_logo(self):
        url = self.upload(picture())["file_url"]
        file = frappe.get_doc("File", {"file_url": url})
        self.assertEqual((file.is_private, file.attached_to_doctype, file.attached_to_field), (0, "PM Settings", "logo"))
        self.assertTrue(url.endswith(".png"))
        self.assertTrue(self.upload(picture("JPEG"), "logo.jpg")["file_url"].endswith(".jpg"))
        self.assertEqual(self.save(logo=url).logo, url)

    def test_replaced_or_unsaved_pictures_are_dropped(self):
        first = self.upload(picture())["file_url"]
        self.save(logo=first)
        second = self.upload(picture(size=(80, 20)))["file_url"]
        never_saved = self.upload(picture(size=(90, 20)), "icon.png", "app_icon")["file_url"]
        self.save(logo=second)
        kept = set(frappe.get_all("File", filters={"attached_to_doctype": "PM Settings"}, pluck="file_url"))
        self.assertIn(second, kept)
        self.assertNotIn(first, kept)
        self.assertNotIn(never_saved, kept)
        self.save(logo=None)
        self.assertNotIn(second, set(frappe.get_all("File", filters={"attached_to_doctype": "PM Settings"},
                                                    pluck="file_url")))

    def test_pictures_come_back_byte_for_byte(self):
        content = picture(size=(600, 600))
        content.decode("windows-1252")  # Frappe's get_content() would hand this one back as (wrong) text
        url = self.upload(content)["file_url"]
        self.assertEqual(branding.file_bytes(frappe.db.get_value("File", {"file_url": url})), content)
        self.assertEqual(branding._data_uri(url), "data:image/png;base64," + base64.b64encode(content).decode())

    def test_only_real_pictures_of_a_sane_size(self):
        svg = b'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
        for content, name in ((svg, "logo.svg"), (b"GIF89a" + b"0" * 64, "logo.gif"), (picture()[:40], "cut.png"),
                              (picture("GIF"), "logo.gif")):
            with self.assertRaises(frappe.ValidationError, msg=name):
                self.upload(content, name)
        with self.assertRaises(frappe.ValidationError):
            self.upload(b"\0" * (crud.IMAGE_MAX_BYTES + 1))
        with self.assertRaises(frappe.ValidationError):
            self.upload(picture(size=(crud.IMAGE_MAX_SIDE + 1, 8)))

    def test_only_image_fields_and_only_with_write_permission(self):
        for field in ("brand_name", "icon_192", "nope"):
            with self.assertRaises(frappe.PermissionError, msg=field):
                self.upload(picture(), fieldname=field)
        staff = make_user(f"brand-staff-{TAG}@example.com", roles=(C.STAFF_ROLE,))
        self.addCleanup(drop_user, staff)
        frappe.set_user(staff)
        with self.assertRaises(frappe.PermissionError):
            self.upload(picture())


class TestLetterhead(BrandCase):
    RESULT = {"title": "Báo cáo thử", "columns": [{"fieldname": "a", "label": "Cột", "fieldtype": "Data"}],
              "rows": [{"a": "Một"}], "summary": None, "info": [], "landscape": False}

    def test_company_letterhead_with_logo(self):
        logo = self.upload(picture())["file_url"]
        self.save(logo=logo, address="Số 1 Đại lộ Bình Dương", phone="0274 1111", email="lienhe@example.com",
                  tax_id="3700000001", brand_color="#0f766e")
        html = output.render_html(self.RESULT, [])
        self.assertIn('data-letterhead="company"', html)
        for text in ("Số 1 Đại lộ Bình Dương", "Điện thoại: 0274 1111", "Email: lienhe@example.com",
                     "Mã số thuế: 3700000001", "data:image/png;base64,"):
            self.assertIn(text, html)
        self.assertNotIn("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", html)
        form = frappe.render_template(form_output.TEMPLATE, {"letterhead": branding.print_header(), "rows": []})
        self.assertIn('data-letterhead="company"', form)

    def test_company_letterhead_without_logo(self):
        html = output.render_html(self.RESULT, [])
        self.assertIn('data-letterhead="company"', html)
        self.assertNotIn("data:image", html)

    def test_state_letterhead(self):
        self.save(print_style=STATE, parent_org="UBND tỉnh Bình Dương", place_name="Thủ Dầu Một",
                  brand_name="Sở Xây dựng")
        html = output.render_html(self.RESULT, [])
        self.assertIn('data-letterhead="state"', html)
        for text in ("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", "Độc lập - Tự do - Hạnh phúc", "UBND tỉnh Bình Dương",
                     "Sở Xây dựng", "Thủ Dầu Một, ngày"):
            self.assertIn(text, html)
        form = frappe.render_template(form_output.TEMPLATE, {"letterhead": branding.print_header(), "rows": []})
        self.assertIn("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", form)

    def test_state_date_follows_the_decree(self):
        self.save(print_style=STATE)
        early, late = branding.print_header("2027-02-05"), branding.print_header("2027-11-21")
        self.assertEqual((early["day"], early["month"], early["year"]), ("05", "02", "2027"))
        self.assertEqual((late["day"], late["month"]), ("21", "11"))
        self.assertEqual(branding.print_header("2027-03-09")["month"], "3")

    def test_text_is_escaped(self):
        self.save(brand_name="Hoa & Sen", address="<img src=x onerror=alert(1)>", tax_id="<b>1</b>")
        html = output.render_html(self.RESULT, [])
        self.assertIn('<div class="lh-name">Hoa &amp; Sen</div>', html)
        self.assertNotIn("<img", html)  # no logo here: any <img> would be the address
        self.assertNotIn("<b>1</b>", html)
