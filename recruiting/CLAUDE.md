# CLAUDE.md — Recruiting Database

Read `AGENTS.md` in this folder first — it is the source of truth for stack,
rules, scoring, localStorage key, and verification. This file exists so Claude
Code finds those instructions; don't duplicate them here (drift).

Quick orientation: vanilla JS, no build step. `data.json` is an export of
Seth's Google Sheet (source of truth); refresh with `refresh-data.py` per
`README.md`. Branch + PR; merge only when Seth says "push it live".
