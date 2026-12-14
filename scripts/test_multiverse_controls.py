"""Exercise controls and two independent browser profiles against an isolated RPC fixture."""

import os, shutil
from playwright.sync_api import sync_playwright

url = os.getenv("MULTIVERSE_URL", "http://127.0.0.1:3000/nfl-multiverse/")
db = {}


def handle(route):
    name = route.request.url.split("pp_")[-1]
    params = route.request.post_data_json
    if name == "login":
        result = dict(username="Tester", token="session-test")
    else:
        assert params["p_token"] == "session-test"
        if name == "save":
            assert not params["p_auto"] and params["p_name"].startswith("[NFL MV] ")
            assert "players" not in params["p_data"]
            db["42"] = dict(
                id="42",
                data=params["p_data"],
                name=params["p_name"],
                updated="2026-12-10",
            )
            result = "42"
        elif name == "get":
            result = db[params["p_id"]]
        elif name == "list":
            result = [dict(id="5", name="Predictor only")] + list(db.values())
        else:
            raise Exception(name)
    route.fulfill(json=result)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=shutil.which("chromium"))
    for width in [1440, 390]:
        page = browser.new_page(viewport=dict(width=width, height=950))
        page.set_default_timeout(15000)
        page.route("https://*.supabase.co/**", handle)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_selector(".commandbar")

        def view(path):
            page.evaluate("(s)=>location.hash=s", path)
            page.wait_for_timeout(460)
            assert page.evaluate(
                "document.documentElement.scrollWidth<=innerWidth"
            ), path

        view("universes")
        page.fill('[name="u"]', "Tester")
        page.fill('[name="p"]', "test-fixture")
        page.click("#login .primary")
        page.wait_for_selector("#remote")
        assert not page.get_by_text("Predictor only").count()
        if width == 390:
            page.click("[data-desk=pull]")
            page.wait_for_selector(".commandbar")
            view("player/00-0036442")
            assert "Vikings" in page.locator(".head").first.inner_text()
            view("events")
            page.wait_for_selector("[data-desk=undo]")
            page.click("[data-desk=undo]")
            page.wait_for_selector(".commandbar")
            view("player/00-0036442")
            assert "Bengals" in page.locator(".head").first.inner_text()
            view("events")
            page.click("[data-desk=redo]")
            page.wait_for_selector(".commandbar")
            view("universes")
            page.click("[data-desk=duplicate]")
            page.wait_for_selector("text=Original timeline · copy")
            page.fill("#branch [name=name]", "What if")
            page.click("#branch .primary")
            page.wait_for_selector(".commandbar")
            assert "What if" in page.locator(".commandbar").inner_text()
        else:
            view("home")
            page.screenshot(path="/tmp/dashboard4.png")
            page.fill("#sentence", "Joe Burrow wins MVP in 2028")
            page.click("#quick button")
            page.wait_for_selector("[data-desk=confirm]")
            assert "MVP" in page.locator("#review").inner_text()
            assert "2028" in page.locator("#review").inner_text()
            view("events/trade/00-0036442")
            page.select_option("[name=to]", "MIN")
            page.select_option(
                "[name=picks]", ["2027-1-MIN", "2028-1-MIN", "2029-1-MIN"]
            )
            page.check("[name=force]")
            page.click("#director .full")
            page.click("[data-desk=confirm]")
            page.wait_for_selector("[data-desk=undo]")
            view("universes")
            page.click("[data-desk=sync]")
            page.wait_for_selector("[data-desk=pull]")
        for path in [
            "events/rating/00-0039577",
            "events/award/00-0039577",
            "events/trade/00-0036442",
            "events/coach/ARI",
            "universes",
        ]:
            view(path)
        print(width, "ok", errors, flush=True)
        assert not errors
        page.close()
    browser.close()
