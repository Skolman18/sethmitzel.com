// mock helper: schedule one answer with the app's own FSRS-6 code (mirrors bc_record_review)
import * as S from '../../js/srs.js';
const a = JSON.parse(process.argv[2]);
const r = S.preview(a.mem, { score: a.score, confidence: a.confidence ?? 2, hinted: a.hinted, kind: a.kind, now: a.now, tz: a.tz || 'UTC' });
process.stdout.write(JSON.stringify(r));
