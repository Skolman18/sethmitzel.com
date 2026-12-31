# python sheet.py <folder with deck.html> <out.webp>
import os, sys
from playwright.sync_api import sync_playwright
from PIL import Image
d, out = os.path.abspath(sys.argv[1]), sys.argv[2]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--no-sandbox"])
    g = b.new_page(viewport={"width": 2880, "height": 2688})
    g.goto("file://" + d + "/deck.html")
    g.screenshot(path=d + "/deck.png")
    b.close()
Image.open(d + "/deck.png").convert("RGB").save(out, quality=88, method=6)
print(os.path.getsize(out))
