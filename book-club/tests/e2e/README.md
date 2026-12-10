# Book Club browser tests

End-to-end tests in real Chrome with Playwright. The database and the AI service are replaced by an
in-memory mock (`mock.py`) that mirrors the `bc_*` functions; scheduling in the mock uses the app's own
FSRS code (`preview.mjs`). Tesseract OCR, fonts and other CDN files are served from local copies.

    pip install playwright opencv-python pillow numpy
    npm i --prefix /tmp/bcdeps tesseract.js@5.1.1 tesseract.js-core@5 @tesseract.js-data/eng @zxing/library@0.21.3 \
        @fontsource/cormorant-garamond @fontsource/literata @fontsource-variable/instrument-sans
    python3 make_synth.py     # synthetic photographed pages (original text) → synth/, page32.jpg
    python3 run.py            # app flows: desktop, phone, AI off/on, retries, offline, account switch, CSP
    python3 ocr_e2e.py        # real OCR on sideways / dim / angled / two-page photos

Set `BC_DEPS` (node_modules with the CDN copies) and `CHROME` if they live elsewhere.
