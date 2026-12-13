"""Last cleanup of every career row before coaching-history.json is written.

Bio scrapers sometimes leave junk: a school cut mid-parenthesis ("LSU (edge rushers"), a role that is really
the next line of the bio ("2025 defensive line", "Tight ends coach - present) special teams"), or a whole
personal-info line read as a job ("Year at LSU (in" / "First birthdate april 16 1996 hometown ...").
tidy_row() repairs what it can and returns None for rows that aren't a coaching job at all.
"""
import html
import re

# a "team" that is really the start of a sentence or a bio heading
BAD_TEAM = re.compile(r"^(?:years?|seasons?|after|before|during|first|second|third|in|at|he|his|from|since|career|born|hometown|"
                      r"education|family|personal|experience|coaching)\b|\babsence\b", re.I)
# personal details, not a job title
PERSONAL = re.compile(r"birth|hometown|\bborn\b|married|\bwife\b|husband|children|daughters?\b|\bsons?\b|bachelor|master'?s degree|"
                      r"graduated from|alma mater|\bnative\b|\bhe (?:returned|was|is|has)\b", re.I)
# a sentence fragment read as a team ("Served as the equipment manager in", "He comes to Storrs in"); lowercase verbs only, so NFL:WAS stays
SENTENCE_TEAM = re.compile(r"\b(?:served|serves|serving|spent|joined|enters|entered|comes|came|returned|returns|helped|moved|is|was|will|has|had)\b|\b[Hh]e\b|\bin$")
YEAR = r"(?:19|20)\d\d"


def _balance(s):
    """Drop an unclosed '(' and everything after it, and stray ')' characters."""
    if s.count('(') > s.count(')'):
        s = s[:s.rfind('(')]
    out, depth = [], 0
    for ch in s:
        if ch == '(':
            depth += 1
        elif ch == ')':
            if not depth:
                continue
            depth -= 1
        out.append(ch)
    return ''.join(out)


def tidy_row(row):
    k, a, b, r = row
    k = re.sub(r'\s+', ' ', _balance(str(k or ''))).strip(' ,;:-–—/')
    if not k or BAD_TEAM.search(k) or SENTENCE_TEAM.search(k) or len(k) > 70:
        return None
    r = html.unescape(str(r or '')).replace('\xa0', ' ')
    if PERSONAL.search(r):
        return None
    r = re.sub(r'^\s*(?:pres(?:ent)?\.?|[A-Z][a-z]{1,4}\.)\)\s*', '', r)                  # "Pres.) safeties", "La.) run game ..."
    m = re.match(rf'^\s*({YEAR})\s+(.+)$', r)                                              # "2025 defensive line": the span runs one more year
    if m and a and int(m.group(1)) - (b or a) in (0, 1) and int(m.group(1)) >= a:
        b, r = int(m.group(1)), m.group(2)
    r = re.sub(r'\s*-\s*(?:present|pres\.?|\d{2,4})\)\s*', ' / ', r)                      # "coach - 17) passing game ..."
    r = r.split(';')[0]                                                                    # "...; 2015-16 defensive graduate assistant"
    r = re.sub(rf'\s*\(?{YEAR}(?:\s*[-–—]\s*(?:{YEAR}|\d\d|present))?\)?\s*$', '', r)      # trailing "2024" / "(2016-2017"
    r = _balance(r)
    r = re.sub(r'\s*/\s*(?:/\s*)+', ' / ', r)
    r = re.sub(r'\s+', ' ', r).strip(' ,;:-–—/')
    r = re.sub(r'(?<=\w{6})\.$', '', r)                                                  # a sentence's period, not "Asst."
    if re.search(rf'\b{YEAR}\b', r) or len(r) > 140:
        return None
    if r:
        r = r[:1].upper() + r[1:]
    return [k, a, b, r]


def tidy_career(rows):
    out, seen = [], set()
    for row in rows:
        t = tidy_row(row)
        if t is None:
            continue
        key = (t[0], t[1], t[2], t[3].lower())
        if key not in seen:
            seen.add(key)
            out.append(t)
    return out
