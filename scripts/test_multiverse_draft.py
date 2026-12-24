"""Check the draft board, a full mock draft and the live draft room."""

import os, shutil
from playwright.sync_api import sync_playwright

url = os.getenv("MULTIVERSE_URL", "http://127.0.0.1:3000/nfl-multiverse/")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for w in (390, 1280, 320):
        p = browser.new_page(viewport={"width": w, "height": 900})
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.set_default_timeout(30000)

        def fits():
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), w

        p.goto(url + "#offseason/draft")
        p.wait_for_selector("#boardFind")
        assert "Drafttek" in p.inner_text("main")
        assert not p.locator("[data-realboard]").count()
        p.fill("#boardFind", "Jeremiah Smith")
        assert "Ohio State" in p.inner_text("#boardRows")
        fits()
        p.fill("#boardFind", "")
        p.click('a[href="#offseason/mock"]')
        p.select_option("#mockTeam", "NYJ")
        p.select_option("#mockRounds", "1")
        fits()
        p.click('[data-mock="start"]')
        p.wait_for_selector("text=on the clock")
        fits()
        p.select_option("#boardPos", "QB")
        name = p.locator("#boardRows tbody tr td:nth-child(2)").first.inner_text()
        p.locator('[data-mock="pick"]').first.click()
        assert name in p.locator("section:has(> h2:text('Your picks'))").inner_text()
        while p.locator('[data-mock="auto"]').count():
            p.click('[data-mock="auto"]')
        p.wait_for_selector("text=draft grade")
        assert p.locator("section:has(> h2:text('Full results')) tbody tr").count() == 32
        fits()
        p.click('[data-mock="new"]')
        p.wait_for_selector("#mockTeam")
        if w == 390:
            # Play to the real draft, skip to one club and take its pick.
            p.goto(url + "#home")
            p.select_option("#jump", "22")
            p.click('[data-to="jump"]')
            p.wait_for_selector("[data-hub]", timeout=60000)
            p.goto(url + "#offseason")
            p.click("[data-hub]")
            for _ in range(3):
                p.wait_for_selector('.offseason [data-step="step"]:not([disabled])')
                p.click('.offseason [data-step="step"]')
                p.wait_for_timeout(1500)
            p.goto(url + "#offseason/draft")
            p.wait_for_selector("#draftTeam")
            fits()
            p.locator("#draftTeam").select_option(index=5)
            p.wait_for_function(
                "(b=>b&&b.textContent.trim()!=='Draft #1')(document.querySelector('[data-pick]'))"
            )
            p.locator("[data-pick]").first.click()
            p.wait_for_timeout(1500)
            fits()
        assert not errors, errors
        print(w, "draft board and mock draft OK", flush=True)
        p.close()
    browser.close()
