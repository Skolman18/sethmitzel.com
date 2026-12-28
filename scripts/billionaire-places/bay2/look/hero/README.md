# The person you play

A character Seth made up (not a real person). `actor.js` moves him, `people.js` loads him from `billionaire-list/bay2/real/people/hero.*`.
Everything runs free on the workspace: no paid 3D service was used. The order:

1. `lm.py`, `fit.py`: 468 face points from Seth's picture; a MakeHuman body and head is bent until its face lands on them
2. `skin.py`: the picture's face goes onto the head, with the light evened out. `layout.py` gives the face extra room in the picture
3. `cloth.py`: a boxy sweatshirt draped over the body in Blender, for real folds
4. `hero.py` + `hair.py`: hood, ribbed cuffs and waistband, pocket, strings, jeans, shoes, about 700 strips of hair
5. `paint.py`: the 2048 picture and the bumps. `look.py`: a quick look without the game. `export.py <folder>`: hero.bin, hero.webp, hero_n.webp

The scripts expect to sit in `/home/claude/h` (see `base.py`; build `ras.so` from `ras.c` with `gcc -O3 -shared -fPIC`), with Seth's picture beside them. The picture is not kept in the repo.
His hoodie is plain gray on purpose: no brand print.
