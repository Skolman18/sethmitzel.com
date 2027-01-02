# Team deathmatch

Mini games, Team deathmatch. Two teams on a barge at `AT` in the bay, first to 30.

| File | Job |
| --- | --- |
| `arena.mjs` | the deck, containers and crates as plain boxes, starts, and the net the bots walk on |
| `rules.mjs` | the match: teams, hits, score, rounds. Runs only in the browser that started it |
| `bots.mjs` | computer players |
| `net.js` | browser to browser links (WebRTC), star shaped around the host |
| `deck.js` | what the barge looks like |
| `game.js` | what one player sees: other players, names, score, menu |
| `screen.js` | the menu and screen, HTML and CSS |

- A room has a 6 character code. The two browsers find each other with a few notes on the site's free Supabase Realtime channel `bay-match-CODE`. Nothing is stored and no game traffic goes there.
- Links are direct, so players can see each other's internet address, and a few strict networks will not connect. Fixing that needs a relay server, which costs money. Ask Seth first.
- The host's tab is the match. When the host leaves, it ends.
- The host checks every message: gun speed, teams, limits. Where a shot went is decided by the one who fired it.
- `?board=local` keeps the finding notes inside one browser, for tests.
- Keys stay as in free roam, except Space jumps, R reloads and Tab shows scores.
