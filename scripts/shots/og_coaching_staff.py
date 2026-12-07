"""Link-preview image for the Coaching Staff Builder (og:image / twitter:image): 1200x630.

Built from the home-page screenshot (shot-coaching-staff.png, refreshed from the live site) with a title band,
so a shared link shows what the tool looks like.

  python scripts/shots/og_coaching_staff.py
"""
import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
W, H = 1200, 630
BAND = 128


def font(size, bold=True):
    names = (['RobotoCondensed-ExtraBold.ttf', 'RobotoCondensed-Bold.ttf', 'DejaVuSansCondensed-Bold.ttf', 'DejaVuSans-Bold.ttf', 'LiberationSans-Bold.ttf']
             if bold else ['Roboto-Regular.ttf', 'DejaVuSans.ttf', 'LiberationSans-Regular.ttf'])
    for n in names:
        for d in ('/usr/share/fonts/truetype/dejavu/', '/usr/share/fonts/truetype/liberation/', '/usr/share/fonts/truetype/roboto/', '/usr/share/fonts/', ''):
            try:
                return ImageFont.truetype(d + n, size)
            except OSError:
                continue
    return ImageFont.load_default()


def main():
    shot = Image.open(ROOT / 'shot-coaching-staff.png').convert('RGB')
    # the screenshot fills the card above the band, scaled to the full width and cropped from the top
    s = shot.resize((W, round(shot.height * W / shot.width)), Image.LANCZOS)
    card = Image.new('RGB', (W, H), '#151516')
    card.paste(s.crop((0, 0, W, H - BAND)), (0, 0))
    d = ImageDraw.Draw(card)
    d.rectangle((0, H - BAND, W, H), fill='#151516')
    d.rectangle((0, H - BAND, W, H - BAND + 6), fill='#d00000')
    d.text((48, H - BAND + 26), 'NFL COACHING STAFF BUILDER', font=font(54), fill='#ffffff')
    d.text((50, H - BAND + 88), 'Build any team’s staff from every NFL and FBS staff. sethmitzel.com', font=font(24, False), fill='#c9cacc')
    out = ROOT / 'og-coaching-staff.png'
    card.save(out, optimize=True)
    print(out.name, card.size, out.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
