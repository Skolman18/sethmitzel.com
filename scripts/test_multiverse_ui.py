from playwright.sync_api import sync_playwright
import shutil
import os

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    for width in (320, 390, 768, 1440):
        page = browser.new_page(viewport=dict(width=width, height=950))
        page.set_default_timeout(20000)
        issues = []
        page.on("pageerror", lambda e: issues.append(str(e)))
        page.goto(
            os.environ.get("MULTIVERSE_URL", "http://127.0.0.1:3000/nfl-multiverse/")
        )

        def view(hash):
            page.evaluate("s=>location.hash=s", hash)
            page.wait_for_timeout(180)
            if hash == "team/MIN":
                grades = page.locator('section:has(h2:text("Coach development"))')
                grades.wait_for()
                assert "fit" in grades.inner_text()
                assert grades.locator(".list").count() >= 3
                if "2029 season" in page.locator("main").inner_text():
                    assert "games" in grades.inner_text().lower()
            assert page.evaluate(
                "document.documentElement.scrollWidth<=innerWidth"
            ), hash

        def jump(w):
            view("home")
            page.select_option("#jump", str(w))
            page.click('button[data-to="jump"]')
            page.wait_for_selector(
                '[data-to="' + str(w + 1) + '"]' if w < 22 else "text=Season complete"
            )

        view("team")
        page.wait_for_selector("main .logo")
        assert page.locator("main .logo").count() == 32
        page.wait_for_function("Array.from(document.images).every(i=>i.naturalWidth>0)")
        view("home")
        page.click("[data-update]")
        page.click("#cancel")
        page.click("[data-new]")
        page.fill("input", "Slovis")
        page.click("#restart .primary")
        view("home")
        if page.locator('#jump option[value="16"]').count():
            jump(16)
        view("awards/AFC")
        assert page.locator("table").first.locator("tbody tr").count() == 44
        view("home")
        if page.locator('#jump option[value="18"]').count():
            jump(18)
        view("awards/ap")
        assert page.locator("table").count() == 3
        jump(21)
        view("awards")
        assert page.locator("main table").count() == 9
        jump(22)
        before = page.locator(".number").first.inner_text()
        page.wait_for_timeout(400)
        page.reload()
        page.wait_for_selector("text=Season complete")
        assert before == page.locator(".number").first.inner_text()
        page.click(".hero")
        page.wait_for_selector("text=Super Bowl MVP")
        page.wait_for_selector("text=Third downs")
        page.wait_for_selector("text=Fourth downs")
        page.wait_for_selector("text=Longest field goal")
        for r in [
            "news/13",
            "news/14",
            "playoffs",
            "awards/ap",
            "awards/AFC",
            "awards",
            "standings",
            "team/MIN",
            "scores/22",
            "leaders",
            "player/00-0023459",
        ]:
            view(r)
        if width in (390, 1440):
            view("home")
            page.click("[data-hub]")
            page.wait_for_selector('[data-step="step"]')
            for phase in ["Contracts & tags", "Free agency", "Draft"]:
                page.click('[data-step="step"]')
                page.wait_for_function(
                    "phase=>document.querySelector('.offseason h2')?.textContent===phase",
                    arg=phase,
                )
            page.wait_for_selector("[data-pick]")
            page.fill("#prospectName", "Manning")
            page.click("[data-search]")
            page.locator("[data-pick]").last.click()
            page.wait_for_selector('[data-pick]:has-text("Draft #2")')
            page.click('[data-step="finish"]')
            page.wait_for_selector('[data-to="1"]')
            page.click('[data-to="1"]')
            page.wait_for_selector('[data-to="2"]')
            page.select_option("#years", "2")
            page.click("[data-years]")
            page.wait_for_selector("text=2029 season", timeout=60000)
            for route in [
                "team/MIN",
                "offseason/cap",
                "offseason/draft",
                "offseason/log",
                "history",
            ]:
                view(route)
            page.click('[data-view="2026"]')
            page.wait_for_selector("[data-return]")
            page.locator("[data-return]").first.click()
            page.reload()
            page.wait_for_selector("text=2029 season")
        print(width, before, issues, flush=True)
        assert not issues
        page.close()
    browser.close()
