"""End-to-end history, replay and staff imports in disposable browser contexts."""

import os, shutil
from playwright.sync_api import sync_playwright

url = os.getenv("MULTIVERSE_URL", "http://127.0.0.1:3000/nfl-multiverse/")
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (390, 1440, 320):
        p = browser.new_page(viewport={"width": width, "height": 910})
        p.set_default_timeout(20000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("console", lambda e: print(e.text[:200]) if e.type == "error" else None)
        p.goto(url)
        p.wait_for_selector("#sentence")

        def fit():
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), p.url

        def view(route, selector):
            p.evaluate("s=>location.hash=s", route)
            p.wait_for_selector(selector)
            fit()

        view("records", "#recordTeam")
        assert "Peyton Manning" in p.inner_text("#museum")
        p.screenshot(path=f"/tmp/records6-{width}.png")
        p.select_option("#recordTeam", "MIN")
        p.wait_for_selector("#museum h2:has-text('Vikings')")
        view("records/career/MIN", "#museum td:has-text('Adrian Peterson')")
        view("player/00-0033873", "#museum details")
        assert "5,097" in p.inner_text("#museum")
        assert "2,018" not in p.inner_text("#museum")
        assert "$1,211,635" in p.locator("#museum").text_content()
        p.locator("#museum").scroll_into_view_if_needed()
        p.screenshot(path=f"/tmp/career6-{width}.png")
        view("team/MIN", "#museum summary:has-text('Franchise history')")
        p.locator("#museum summary").first.click()
        fit()
        view("leaders/pass/career", "#museum td:has-text('Mahomes')")
        view("history", "#museum td:has-text('Kurt Warner')")
        view("history/2025", "#museum h1:has-text('2025 standings')")
        assert p.locator("#museum table").first.locator("tbody tr").count() == 32
        p.evaluate("""() => {
         localStorage.setItem("csb:staff:MIN",JSON.stringify({HC:{c:{n:"Test coach"}},slots:[{role:"QB",c:{n:"Test assistant"}}]}))
         localStorage.setItem("pp-nfl-2026","p=.271h&sc=271.17.34")
        }""")
        view("connect/staff/MIN", "#sourceForm button:enabled")
        p.click("#sourceForm button")
        p.click("#incoming button")
        p.wait_for_url("**#team/MIN")
        p.wait_for_selector("main td:has-text('Test coach')")
        p.wait_for_selector("main td:has-text('Test assistant')")
        view("connect/predictor", "#sourceForm button:enabled")
        p.click("#sourceForm button")
        p.click("#incoming button")
        p.wait_for_selector("summary:has-text('Predictor picks')")
        view("home", "#jump")
        p.select_option("#jump", "22")
        p.click('[data-to="jump"]')
        p.wait_for_selector("text=Season complete")
        view("hall", ".induction")
        assert 3 <= p.locator(".induction h2").count() <= 7
        assert p.locator("#museum tbody tr").count() == 15
        p.screenshot(path=f"/tmp/hall6-{width}.png")
        view("history", "[data-export]")
        p.click("[data-export]")
        p.wait_for_selector("#mv-replay:visible")
        assert "2026" in p.inner_text("#mv-replay")
        assert p.locator(".pp-team.win").count() > 0
        p.locator(".pp-team.win").first.click()
        assert (
            p.evaluate("localStorage.getItem('pp-nfl-2026')") == "p=.271h&sc=271.17.34"
        )
        p.click('[data-week="po"]')
        # Changing a regular-season pick may open an earlier round.
        # Mobile shows only one round at a time.
        p.wait_for_selector(".pp-bracket")
        if p.locator('.pp-rounds button[data-round="sb"]').is_visible():
            p.click('.pp-rounds button[data-round="sb"]')
        p.wait_for_selector(".pp-sb")
        p.click("#mv-replay a")
        p.wait_for_selector("[data-view='2026']")
        print(width, "verified", errors, flush=True)
        assert not errors
        p.close()
    browser.close()
