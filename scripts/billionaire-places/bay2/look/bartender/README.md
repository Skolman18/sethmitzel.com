# The Boathouse bartender

Built the same way as the person you play (see `../hero/README.md`), from the four-view reference sheets. These files replace the ones of the same name in `../hero/`; copy both into `/home/claude/h`, these last. `lmrun.py` finds the face points and `longhair.py` takes the place of `hair.py`.

Order: `lmrun.py`, `fit.py`, `skin.py`, `cloth.py`, `hero.py`, `paint.py`, `export.py <real/people>`. Writes `bartender.bin`, `bartender.webp`, `bartender_n.webp`. Raise `V` in `extra` (`people.js`) when they change.

He has the same 24 bones as everyone else, so the captured clips move him. `../bartender.js` picks them: working, then a turn of standing, talking or shifting his weight. The reference pictures are not in the repo, and the crown on the hoodie is left off.
