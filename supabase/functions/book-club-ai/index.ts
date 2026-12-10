// Book Club AI service (Supabase Edge Function "book-club-ai").
// Deployed to Supabase project sethmitzel-polls as "book-club-ai" (verify_jwt off: it checks the Book Club token itself).
//
// One endpoint, many tasks. The browser sends { token, task, input }. We check the Book Club session
// token and the hourly/daily limit with bc_ai_gate (service role), then call the configured model.
// Keys live only in Edge Function secrets, never in the page.
//
// Secrets / settings (Supabase → Edge Functions → Secrets):
//   ANTHROPIC_API_KEY   — turns AI on (Claude). Or OPENAI_API_KEY with BC_PROVIDER=openai.
//   BC_PROVIDER         — "anthropic" (default) or "openai"
//   BC_MODEL_SMART      — model for grading, teach-back, tutoring, study materials (default claude-sonnet-5-5)
//   BC_MODEL_FAST       — model for small jobs like OCR cleanup and link suggestions (default claude-haiku-5-5)
//   BC_WEB_SEARCH       — "on" lets Research use Claude's web search tool (billed per search). Default off.
//   BC_LIMIT_HOUR / BC_LIMIT_DAY — AI calls allowed per account (default 120 / 600)

const SB_URL = Deno.env.get('SUPABASE_URL')!;
const SB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const PROVIDER = (Deno.env.get('BC_PROVIDER') || (Deno.env.get('ANTHROPIC_API_KEY') ? 'anthropic' : Deno.env.get('OPENAI_API_KEY') ? 'openai' : 'none')).toLowerCase();
const SMART = Deno.env.get('BC_MODEL_SMART') || (PROVIDER === 'openai' ? 'gpt-4.1' : 'claude-sonnet-5-5');
const FAST = Deno.env.get('BC_MODEL_FAST') || (PROVIDER === 'openai' ? 'gpt-4.1-mini' : 'claude-haiku-5-5');
const WEB = (Deno.env.get('BC_WEB_SEARCH') || 'off') === 'on';
const LIM_H = +(Deno.env.get('BC_LIMIT_HOUR') || 120), LIM_D = +(Deno.env.get('BC_LIMIT_DAY') || 600);

const ORIGINS = ['https://sethmitzel.com', 'https://www.sethmitzel.com', 'https://skolman18.github.io', 'http://localhost:8765', 'http://127.0.0.1:8765'];
function cors(req: Request) {
  const o = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Vary': 'Origin',
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

// ---------- shared rules every task follows ----------
const RULES = `You are part of Book Club, a personal learning system. Rules you must follow:
- Source integrity: material marked SOURCE TEXT is from pages the learner photographed. Only call something a quotation if it appears word for word in SOURCE TEXT. Never invent quotations, page numbers, citations, statistics or links.
- Page references: only use page numbers that appear in [p. N] markers in SOURCE TEXT. If you cannot tie a point to a marked page, leave page_ref empty.
- Label anything that comes from outside the supplied text as outside knowledge (field "source": "outside").
- Represent the author's argument fairly as the author's argument ("the author argues..."). Do not endorse or attack it. Where experts or critics genuinely disagree, say so briefly and fairly.
- Build understanding, not dependence: prefer questions that make the learner think. Never be condescending.
- Output strictly valid JSON matching the requested shape, with no commentary outside it.`;

type Msg = { role: 'user' | 'assistant'; content: string };

async function callModel(opts: { system: string; messages: Msg[]; fast?: boolean; maxTokens?: number; web?: boolean }) {
  const model = opts.fast ? FAST : SMART;
  if (PROVIDER === 'anthropic') {
    const body: Record<string, unknown> = { model, max_tokens: opts.maxTokens || 4000, system: opts.system, messages: opts.messages };
    if (opts.web && WEB) body.tools = [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }];
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d?.error?.message || 'AI provider error');
    const text = (d.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
    const cites: { title: string; url: string }[] = [];
    for (const b of d.content || []) for (const c of b.citations || []) if (c.url) cites.push({ title: c.title || c.url, url: c.url });
    return { text, cites, model };
  }
  if (PROVIDER === 'openai') {
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + Deno.env.get('OPENAI_API_KEY'), 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: opts.maxTokens || 4000, messages: [{ role: 'system', content: opts.system }, ...opts.messages], response_format: { type: 'json_object' } }),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d?.error?.message || 'AI provider error');
    return { text: d.choices?.[0]?.message?.content || '', cites: [], model };
  }
  throw new Error('AI is not set up yet.');
}

function parseJSON(text: string) {
  const s = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(s); } catch { /* fall through */ }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
  throw new Error('The AI reply was not readable. Try again.');
}

async function ask(system: string, user: string, o: { fast?: boolean; maxTokens?: number; web?: boolean } = {}) {
  const r = await callModel({ system: RULES + '\n\n' + system, messages: [{ role: 'user', content: user }], ...o });
  const out = parseJSON(r.text);
  return { ...out, _model: r.model, _cites: r.cites };
}

const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);
const learnerBlock = (i: any) => i.learner ? `\nLEARNER CONTEXT (what they know and struggle with):\n${clip(JSON.stringify(i.learner), 6000)}` : '';

// ---------- tasks ----------
const TASKS: Record<string, (i: any) => Promise<any>> = {
  async status() { return { provider: PROVIDER, ready: PROVIDER !== 'none', smart: SMART, fast: FAST, web: WEB }; },

  // Study materials for a chapter/section from scanned pages.
  async materials(i) {
    return ask(`Create study materials from the SOURCE TEXT for one chapter or section.
Return JSON: {
 "summary": {"main_argument": str, "supporting_ideas": [str], "conclusions": [str], "why_it_matters": str},
 "takeaways": [{"text": str, "page_ref": str}],
 "concepts": [{"name": str, "kind": "concept"|"term"|"person"|"event"|"date"|"place", "definition": str, "explanation": str (plain English), "why_matters": str, "example": str, "page_ref": str, "source": "pages"|"outside"}],
 "causes": [{"what": str, "why": str, "caused_by": str, "result": str, "counterfactual": str, "page_ref": str}],
 "deep_questions": [str],
 "connections": [{"existing_concept": str (exact name from EXISTING CONCEPTS or ""), "new_concept": str, "why": str}]
}
Keep it focused: 3-7 takeaways, the 4-12 most important concepts/terms/people/events, 2-5 cause-and-effect items when relevant, 3-5 deep questions. Prioritize conceptual importance over trivia.`,
      `BOOK: ${clip(i.book, 300)}\nCHAPTER: ${clip(i.chapter, 300)}\nEXISTING CONCEPTS: ${clip(JSON.stringify(i.existing || []), 4000)}\n\nSOURCE TEXT:\n${clip(i.text, 60000)}`, { maxTokens: 6000 });
  },

  // Questions for concepts, each with a written rubric so grading is consistent.
  async questions(i) {
    return ask(`Write assessment questions. Mix of types, mostly ones that need real recall and understanding (free, short, why, explain, scenario), plus some mc/tf/blank for variety.
Return JSON: {"questions": [{"concept": str (exact concept name given), "type": "free"|"short"|"why"|"explain"|"scenario"|"mc"|"tf"|"blank",
 "prompt": str, "choices": [str] (mc only, 4 plausible options), "answer": str (mc: exact choice text; tf: "true"/"false"; blank: answer, alternatives separated by |; written types: a model strong answer),
 "rubric": [{"point": str, "weight": 1|2}] (2-5 checkable points a strong answer must contain; required for written types),
 "hint": str (a nudge that does not give the answer away), "difficulty": 1-4, "skill": "recall"|"comprehension"|"application"|"analysis"|"comparison"|"cause-effect"|"critical", "page_ref": str}]}
Rules: do not test exact wording of a paragraph; test meaning. Blanks must use the prompt with ____ for the gap. Difficulty requested: ${clip(i.difficulty || 'mixed', 20)}. Count: ${Math.min(+i.count || 6, 25)}.`,
      `CONCEPTS:\n${clip(JSON.stringify(i.concepts || []), 20000)}\n\nSOURCE TEXT (may be empty):\n${clip(i.text || '', 40000)}${learnerBlock(i)}`, { maxTokens: 6000 });
  },

  // Grade a written answer against its rubric.
  async grade(i) {
    return ask(`Grade the learner's written answer against the RUBRIC using meaning, not wording. Polished phrasing or vocabulary earns nothing by itself; a correct idea in plain words earns full credit.
For every rubric point (same order) give "full", "partial" or "none".
Return JSON: {"marks": ["full"|"partial"|"none"], "correct": [str], "missing": [str], "misconceptions": [str], "feedback": str (2-4 sentences, encouraging, specific), "strong_answer": str, "underlying_concept": str}`,
      `QUESTION: ${clip(i.prompt, 2000)}\nRUBRIC: ${clip(JSON.stringify(i.rubric || []), 3000)}\nMODEL ANSWER: ${clip(i.answer, 3000)}\nSOURCE: ${clip(i.source || '', 8000)}\n\nLEARNER ANSWER:\n${clip(i.response, 6000)}`, { maxTokens: 1500 });
  },

  // Teach It Back / Feynman / Explain to a beginner.
  async teachback(i) {
    return ask(`The learner is explaining a concept in their own words (possibly a speech transcript — ignore filler words, false starts and grammar). Judge substance only; do not reward confidence or vocabulary.
Score each dimension 0-4: accuracy, completeness, understanding, logic, plain_language, relationships, application.
Return JSON: {"scores": {...}, "overall": 0-100, "understood": [str], "partial": [str], "misunderstood": [str], "missed": [str], "gaps": [str] (specific things to revisit), "jargon": [str] (terms they leaned on without explaining),
 "next_challenge": str (one follow-up question that pushes deeper — a question, not the answer), "encouragement": str (one honest sentence), "revisit_pages": [str]}
${i.mode === 'feynman' ? 'Feynman mode: flag any place a simpler explanation was possible, and whether the gaps mean they should go back to the source.' : ''}
${i.mode === 'beginner' ? 'Beginner mode: also include "beginner_question": a question a curious beginner would naturally ask next.' : ''}
Previous attempts are given so you can note improvement honestly.`,
      `CONCEPT: ${clip(JSON.stringify(i.concept), 4000)}\nSOURCE TEXT: ${clip(i.text || '', 20000)}\nPREVIOUS ATTEMPTS: ${clip(JSON.stringify(i.previous || []), 4000)}\n\nEXPLANATION:\n${clip(i.transcript, 12000)}`, { maxTokens: 2500 });
  },

  // Tutor / Socratic / Debate conversation.
  async tutor(i) {
    const style: Record<string, string> = {
      tutor: 'Teach clearly and adapt. If the learner has struggled with this before, try a different approach than last time (analogy, example, smaller parts). End with a short check question most of the time.',
      socratic: 'Be Socratic: usually answer with one well-aimed question that moves the learner toward the idea instead of giving it. Give a direct answer only if they are stuck after two tries.',
      debate: 'Debate partner: the learner defends a position. Steelman the other side, challenge assumptions, ask for evidence, concede good points honestly. Do not simply agree; do not lecture. Keep it to one or two points per turn.',
      beginner: 'Play a curious beginner who knows nothing about the topic. Ask increasingly specific questions about what the learner explains, and point out (in character) when something did not make sense.',
    };
    const sys = RULES.replace('Output strictly valid JSON matching the requested shape, with no commentary outside it.', '') + `
${style[i.mode] || style.tutor}
Explanation style requested: ${clip(i.style || 'normal', 80)}.
Ground answers in SOURCE TEXT when it is about the book. If the answer is not in the supplied pages, say so plainly, then you may add outside knowledge clearly introduced with "Outside the book:". Cite pages as (p. N) only from [p. N] markers.
Reply in plain conversational prose (short paragraphs, light markdown ok). No JSON.
CONTEXT:\nBOOK: ${clip(i.book || '', 300)}\nCONCEPTS: ${clip(JSON.stringify(i.concepts || []), 8000)}\nSOURCE TEXT:\n${clip(i.text || '', 40000)}${learnerBlock(i)}`;
    const msgs: Msg[] = (i.messages || []).slice(-20).map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: clip(m.content, 6000) }));
    const r = await callModel({ system: sys, messages: msgs, maxTokens: 1500 });
    return { reply: r.text, _model: r.model };
  },

  // Learn Anything: overview + modules (kept short; learner picks depth).
  async pathway(i) {
    return ask(`Design a learning pathway for the goal. Start small: an overview and 4-7 modules from foundations to advanced. Do not write lessons yet.
Return JSON: {"title": str, "overview": str, "level_assumed": str, "prerequisites": [str], "subjects": [str],
 "modules": [{"title": str, "objectives": [str] (3-5, each starting "Explain/Distinguish/Apply/Describe..."), "why": str}],
 "resources": [{"title": str, "kind": "primary"|"government"|"academic"|"book"|"institution", "publisher": str, "note": str}] (well-known, reliable resources by name; NO URLs unless you are certain),
 "placement_questions": [str] (3 quick questions to find out what the learner already knows)}`,
      `GOAL: ${clip(i.goal, 1000)}\nLEARNER SAYS THEIR LEVEL IS: ${clip(i.level || 'not stated', 200)}${learnerBlock(i)}`, { maxTokens: 3500 });
  },

  async lesson(i) {
    return ask(`Write one module lesson for self-study, then the concepts and questions to remember it.
Return JSON: {"lesson": str (markdown, 500-1200 words, plain English, examples, one analogy; mark contested points and give the main positions), "established_vs_interpretation": [str],
 "concepts": [{"name": str, "kind": str, "definition": str, "explanation": str, "why_matters": str, "example": str}],
 "questions": [same shape as the questions task, 5-8], "sources": [{"title": str, "url": str, "publisher": str, "date": str}] (only if you have real sources from web search; otherwise [])}`,
      `PATHWAY: ${clip(i.pathway, 500)}\nMODULE: ${clip(i.module, 500)}\nOBJECTIVES: ${clip(JSON.stringify(i.objectives || []), 2000)}${learnerBlock(i)}`, { maxTokens: 7000, web: true });
  },

  async research(i) {
    return ask(`Research the learner's question. Prefer primary sources, government publications, academic research and reputable institutions. Separate established facts from interpretations. Note publication dates and uncertainty.
Return JSON: {"answer": str (markdown), "facts": [str], "interpretations": [{"view": str, "who": str}], "uncertainty": str, "sources": [{"title": str, "url": str, "publisher": str, "date": str}]}
Only list sources you actually used from web search results; never make up a URL. If web search is unavailable, return "sources": [] and say the answer is from general knowledge.`,
      `QUESTION: ${clip(i.question, 2000)}${learnerBlock(i)}`, { maxTokens: 4000, web: true });
  },

  // Suggest links between concepts (only between the given ids, each with a reason).
  async connect(i) {
    return ask(`Find genuine relationships between NEW concepts and EXISTING concepts (often from other books or subjects). Only propose a link when you can state a concrete reason; zero links is a fine answer. Never invent a link to make a graph look full.
Return JSON: {"links": [{"a": id, "b": id, "relation": "builds-on"|"contrasts"|"causes"|"example-of"|"same-idea"|"related", "why": str, "authors_disagree": str}]}`,
      `NEW: ${clip(JSON.stringify(i.fresh || []), 12000)}\nEXISTING: ${clip(JSON.stringify(i.existing || []), 20000)}`, { fast: true, maxTokens: 2500 });
  },

  async gaps(i) {
    return ask(`Knowledge Gap Finder. From the learner's weak concepts, wrong answers and teach-back gaps, identify missing PREREQUISITE knowledge (the thing underneath that is causing the trouble).
Return JSON: {"gaps": [{"prerequisite": str, "evidence": str, "affects": [str], "mini_lesson": str (150-250 words, plain English), "check_question": str}]}`,
      `DATA: ${clip(JSON.stringify(i.data || {}), 20000)}`, { maxTokens: 3000 });
  },

  async challenge(i) {
    return ask(`Create one Knowledge Challenge that requires connecting ideas from different books or subjects the learner has studied.
Return JSON: {"title": str, "scenario": str, "question": str, "concepts": [str], "rubric": [{"point": str, "weight": 1}], "strong_answer": str}`,
      `CONCEPTS BY SOURCE: ${clip(JSON.stringify(i.concepts || []), 15000)}`, { maxTokens: 2000 });
  },

  async ocr_cleanup(i) {
    return ask(`Fix OCR mistakes in this page text: broken words, hyphenation across lines, l/1 and rn/m confusions, running heads and page numbers. Do NOT reword, summarize or "improve" the author's text.
Return JSON: {"text": str, "page_number_seen": number|null, "notes": str}`,
      clip(i.text, 20000), { fast: true, maxTokens: 6000 });
  },

  async recommend(i) {
    return ask(`Suggest at most 5 next books or subjects that would expand the learner's knowledge, based on what they studied and where they are weak. Include at least one that presents a different perspective from what they have read. Explain why each fits.
Return JSON: {"items": [{"title": str, "author": str, "kind": "book"|"subject", "why": str, "perspective": str}]}`,
      `STUDIED: ${clip(JSON.stringify(i.studied || []), 8000)}`, { fast: true, maxTokens: 1500 });
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'POST only' }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json(req, { error: 'Bad request' }, 400); }
  const task = String(body?.task || '');
  const fn = TASKS[task];
  if (!fn) return json(req, { error: 'Unknown task' }, 400);
  if (JSON.stringify(body).length > 400000) return json(req, { error: 'Too much text at once. Send fewer pages.' }, 413);
  if (task === 'status') return json(req, await fn({}));
  if (PROVIDER === 'none') return json(req, { error: 'AI is not set up yet.', setup: true }, 503);

  // Check the Book Club session and count the call.
  const g = await fetch(`${SB_URL}/rest/v1/rpc/bc_ai_gate`, {
    method: 'POST',
    headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_token: String(body.token || ''), p_task: task, p_per_hour: LIM_H, p_per_day: LIM_D }),
  }).then(r => r.json()).catch(() => null);
  if (!g?.ok) return json(req, { error: g?.error || 'Could not check your sign-in.' }, 401);

  try {
    const out = await fn(body.input || {});
    return json(req, out);
  } catch (e) {
    console.error(task, (e as Error).message);   // message only — never the learner's text
    return json(req, { error: (e as Error).message || 'AI request failed' }, 502);
  }
});
