# Leaderboard referee (Supabase Edge Function `elf-run`)

`elf-run.ts` is deployed to the `sethmitzel-polls` Supabase project as the `elf-run`
function (JWT check off; it does its own validation). It imports the game code
straight from this repo at one pinned commit (`__SHA__`), replays every round a
player sends, and keeps the score itself. Players can only post that score.

When you change anything that affects gameplay (engine, map, config, rounds, towers, dmath):
1. bump `ENGINE_VERSION` in `js/engine.js`,
2. push, then redeploy `elf-run` with `__SHA__` replaced by the new commit.
Players on the old version are told to refresh.

Tables: `elf_runs` (one row per campaign, server-only) and `elf_scores` (Top 10,
read through the `elf_top_scores()` function).
