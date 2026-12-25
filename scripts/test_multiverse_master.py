"""Master Box and game-correction integration. Run against the local site root."""

import os, shutil
from playwright.sync_api import sync_playwright

url = os.environ.get("MULTIVERSE_URL", "http://127.0.0.1:3000/nfl-multiverse/")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    for width in [390, 1440, 320]:
        page = browser.new_page(viewport=dict(width=width, height=920))
        page.set_default_timeout(12500)
        issues = []
        page.on("pageerror", lambda e: issues.append(str(e)))
        page.on(
            "request",
            lambda r: (
                issues.append(r.url)
                if r.url.startswith("https:") and "sethmitzel.com" not in r.url
                else None
            ),
        )

        def fit():
            assert page.evaluate(
                "document.documentElement.scrollWidth<=innerWidth"
            ), page.url

        def review(s):
            page.fill("#sentence", s)
            page.click("#quick button")

        def set_up(s):
            """Type without applying, then wait for the plan."""
            page.fill("#sentence", s)
            page.wait_for_selector(".scenario")

        def view(s):
            page.evaluate("s=>location.hash=s", s)
            page.wait_for_timeout(350)

        page.goto(url)
        page.wait_for_selector("#sentence")
        page.fill("#sentence", "Burro")
        page.wait_for_selector('#matches button:has-text("Joe Burrow")')
        page.click('#matches button:has-text("Joe Burrow")')
        assert "Joe Burrow" in page.input_value("#sentence")
        page.fill("#sentence", "JJ wins MVP in 2029")
        page.select_option("#resolve", "00-0039923")
        assert "McCarthy" in page.inner_text("#review")
        review("Burrow wins MVP in 2028 and McCarthy wins MVP in 2028")
        page.wait_for_selector(".warn")
        assert not page.locator(".masterDone").count()
        set_up("Joe Burow wins MVP in 2028 and McCarthy wins MVP in 2029")
        page.wait_for_function("document.querySelectorAll('.scenario').length===2")
        assert not page.locator(".warn").count()
        fit()
        page.screenshot(path=f"/tmp/master{width}.png")
        page.locator("[data-master=edit]").first.click()
        page.fill("[name=year]", "2030")
        page.click("#director .full")
        page.click("[data-desk=confirm]")
        page.wait_for_selector(".scenario")
        assert "2030" in page.inner_text("#review")
        page.click("#quick button")
        page.wait_for_selector(".masterDone")
        assert page.url.endswith("#master")
        view("events")
        page.wait_for_selector("[data-desk=undo]")
        assert page.locator("[data-desk=change]").count() == 2
        page.click("#masterLink")
        page.click("[data-master=guide]")
        page.fill("#whoFind", "Slovis")
        page.select_option("#what", "injury")
        page.select_option("#moment", "next")
        page.click("[data-master=details]")
        page.fill("[name=weeks]", "6")
        page.click("#director .full")
        page.click("[data-desk=confirm]")
        page.wait_for_selector(".scenario")
        assert "6 weeks" in page.inner_text("#review")
        page.fill(
            "#sentence",
            "In year 5 Slovis tears his ACL, Arizona drafts a QB in round 3 who plays great the rest of the year, then they trade him for a 2nd.",
        )
        page.select_option("#resolve", "sim")
        page.wait_for_selector(".scenario")
        assert page.locator(".scenario").count() == 5
        fit()
        # One press from the dashboard, one press to undo.
        view("home")
        set_up("Joe Burrow throws for 5,000 yards and 45 touchdowns in 2027")
        assert "45 passing TDs" in page.inner_text("#review")
        page.press("#sentence", "Enter")
        page.wait_for_selector(".masterDone")
        assert page.url.endswith("#home")
        assert "5,000 passing yards" in page.inner_text(".masterDone")
        assert "2027 season" in page.inner_text("[data-master=play]")
        fit()
        page.click("[data-master=undo]")
        page.wait_for_selector(".masterDone", state="detached")
        assert "45 touchdowns" in page.input_value("#sentence")
        view("events")
        assert page.locator("[data-desk=change]").count() == 2
        view("home")
        review("Zzyzx Qwerty throws for 4,000 yards")
        page.wait_for_selector(".masterError")
        fit()
        # A move and a named draft pick in one plain sentence.
        set_up(
            "Have Puka Nakua sign with the Raiders and the Raiders draft Charlie Becker"
        )
        plan = page.inner_text("#review")
        assert "Puka Nacua signs with the Raiders" in plan
        assert "The Raiders draft Charlie Becker" in plan
        assert not page.locator(".warn").count()
        fit()
        page.screenshot(path=f"/tmp/plain{width}.png")
        page.locator("[data-master=edit]").nth(1).click()
        assert page.input_value("[name=prospect]") == "Charlie Becker"
        page.select_option("[name=round]", "2")
        fit()
        page.click("#director .full")
        page.click("[data-desk=confirm]")
        page.wait_for_selector(".scenario")
        assert "in round 2" in page.inner_text("#review")
        # Half understood: say which half, then do the rest on request.
        view("home")
        review("Puka Nacua signs with the Raiders and the moon turns purple")
        page.wait_for_selector("[data-master=rest]")
        assert "moon turns purple" in page.inner_text("#assist")
        assert not page.locator(".masterDone").count()
        fit()
        page.click("[data-master=rest]")
        page.wait_for_selector(".masterDone")
        page.click("[data-master=undo]")
        page.wait_for_selector(".masterDone", state="detached")
        view("scores/13")
        page.locator('a[href="#box/2026_13_PHI_ARI"]').last.click()
        page.click('a[href="#editbox/2026_13_PHI_ARI"]')
        page.wait_for_selector("#changeGame")
        fit()
        page.fill("[name=as]", "42")
        page.fill("[name=hs]", "24")
        page.locator('[data-cell$="/pass"]').first.fill("401")
        page.screenshot(path=f"/tmp/stat{width}.png")
        page.click("#changeGame .primary")
        page.wait_for_selector("[data-apply-game]")
        fit()
        page.click("[data-apply-game]")
        page.wait_for_selector('.hero .tag:has-text("Edited")')
        assert "42 – 24" in page.inner_text(".hero")
        assert "401" in page.inner_text("main")
        page.wait_for_timeout(400)
        page.reload()
        page.wait_for_selector('.hero .tag:has-text("Edited")')
        page.click('a[href="#events"]')
        page.click("[data-desk=undo]")
        page.wait_for_selector("#sentence")
        view("box/2026_13_PHI_ARI")
        assert "38 – 39" in page.inner_text(".hero")
        print(width, issues, flush=True)
        assert not issues
        page.close()
    browser.close()
