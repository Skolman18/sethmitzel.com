"""Exercise the coaching report in a clean local or public browser session."""
import os
import shutil
from playwright.sync_api import sync_playwright

url = os.environ.get("MULTIVERSE_URL", "http://127.0.0.1:3000/nfl-multiverse/")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    for width in [390, 320, 1440]:
        page = browser.new_page(viewport={"width": width, "height": 910})
        page.set_default_timeout(30000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.select_option("#jump", "22")
        page.click('button[data-to="jump"]')
        page.click("[data-hub]")
        page.click('a:has-text("See new hires")')
        header = page.locator('h2:has-text("head coaching hires")')
        header.wait_for()
        report = header.locator("..")
        before = report.inner_text()
        print(width, before[:190], flush=True)
        assert "from " in before.lower()
        page.click('summary:has-text("Coordinator hires")')
        assert page.locator("details[open] .list").count()>0
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.wait_for_timeout(500)
        page.reload()
        header.wait_for()
        assert report.inner_text() == before
        assert not errors, errors
        page.close()
    browser.close()
