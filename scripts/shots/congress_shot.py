"""Home-page card screenshot for the Congress Tracker (1280x800).
Run from the repo root with a local server on :8765 (see update-congress.yml)."""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
    pg.goto('http://localhost:8765/congress.html')
    pg.wait_for_load_state('networkidle')
    pg.wait_for_timeout(2000)
    pg.screenshot(path=str(ROOT / 'shot-congress.png'))
    b.close()
    print('congress shot saved')
