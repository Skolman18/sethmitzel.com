# Tasks

One file per task, so two tools never edit the same list. The commands in `docs/ai-workflow.md` keep the header up to date.

- **level:** routine, intermediate, advanced or critical
- **status:** ready, blocked, active, paused or complete
- **files:** everything the task may change (`dir/**` for a whole folder). This is what stops two tools colliding, so keep it narrow.
- **needs:** tasks that must be merged first
- **verified, review:** filled in by `verify` and `review`

A good task fits in one sitting, can be tested by itself, and says exactly what "done" means. Split anything bigger.
