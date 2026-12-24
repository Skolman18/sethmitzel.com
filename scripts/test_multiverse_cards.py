"""Check real cutouts, linked seasons, historical and simulated box scores."""

import os, shutil
from playwright.sync_api import sync_playwright

url = os.getenv("MULTIVERSE_URL", "http://127.0.0.1:3000/nfl-multiverse/")
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    for w in (390, 1440, 320):
        p = browser.new_page(viewport={"width": w, "height": 920})
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.set_default_timeout(18000)

        def fits():
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), (
                w,
                p.url,
            )

        p.goto(url + "#player")
        p.fill("#findPlayer", "Justin Jefferson")
        p.click('#playerList a:has-text("Justin Jefferson")')
        p.wait_for_selector("img.cutout")
        p.wait_for_selector("#museum details")
        assert "4× Pro Bowl" in p.inner_text(".honors")
        assert "2× First-team All-Pro" in p.inner_text(".honors")
        assert p.locator("#museum td:has-text('First Team All-Pro')").count() == 2
        p.wait_for_selector(".season .stat")
        p.wait_for_selector("#performances tbody tr")
        assert p.locator("#performances tbody tr").count() == 5
        assert "Vikings" in p.inner_text(".bio")
        assert (
            p.locator(".credit a")
            .first.get_attribute("href")
            .startswith("https://commons.wikimedia.org/")
        )
        fits()
        p.screenshot(path=f"/tmp/card7-{w}.png")
        p.click('#museum a[href$="/log/2022"]')
        p.wait_for_selector("#logYear")
        p.wait_for_selector(".gameLogs tbody tr")
        # Seventeen games and one playoff game, each section with two summary rows.
        assert p.locator(".gameLogs tbody tr").count() == 22
        assert "184" in p.locator(".gameLogs tbody tr").first.inner_text()
        fits()
        p.screenshot(path=f"/tmp/games7-{w}.png")
        p.select_option("#logYear", "2026")
        p.wait_for_selector('.gameLogs a[href^="#box/"]', state="attached")
        p.locator('.gameLogs a[href^="#box/"]').first.click()
        p.wait_for_selector('main a[href="#player/00-0036322"]')
        p.locator('main a[href="#player/00-0036322"]').first.click()
        p.click(".bio a:has-text('Stats')")
        p.wait_for_selector("#museum .tables h2:has-text('Regular season')")
        assert "1,809" in p.inner_text("#museum")
        p.click("#museum a:has-text('Per game')")
        p.wait_for_selector("#museum .on:has-text('Per game')")
        assert "106.4" in p.inner_text("#museum")
        fits()
        p.click(".bio a:has-text('Ratings')")
        p.wait_for_selector("text=Estimated ratings")
        p.click(".bio a:has-text('Contract')")
        p.wait_for_selector("text=Annual value")
        fits()
        p.click('#nav a[href="#home"]')
        p.select_option("#jump", "18")
        p.click('[data-to="jump"]')
        p.wait_for_selector('button[data-to="19"]')
        p.evaluate('location.hash="player/00-0033873/log"')
        p.wait_for_selector(".gameLogs .sim")
        fits()
        if w == 390:
            p.click('#nav a[href="#home"]')
            p.select_option("#years", "1")
            p.click("[data-years]")
            p.wait_for_selector("text=2027 season", timeout=60000)
            p.evaluate('location.hash="news"')
            p.wait_for_selector('h2:has-text("offseason report")')
            fits()
            p.evaluate('location.hash="player/00-0033873/log/2026"')
            p.wait_for_selector(".gameLogs [data-game]", state="attached")
            p.locator(".gameLogs [data-game]").first.click()
            p.wait_for_selector("[data-return]")
            p.wait_for_selector('main a[href="#player/00-0033873"]')
            assert "#box/" in p.url
            fits()
        assert not errors, errors
        print(w, "player card and game logs OK", flush=True)
        p.context.close()
    browser.close()
