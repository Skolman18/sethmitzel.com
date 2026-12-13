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
# a position, a bowl game or a news event read as the team ("Running back", "Fall Camp Week 3", "National Signing Day")
NOT_TEAM = re.compile(r"^(?:(?:inside |outside |offensive |defensive )?(?:running|wide|line|tight|quarter|full|half|corner|defensive|offensive)\s*(?:backs?|receivers?|ends?|line(?:man|men)?|backers?)|"
                      r"inside linebackers?|outside linebackers?|linebackers?|safet(?:y|ies)|nickel|special teams)$|"
                      r"\b(?:camp|signing day|practice|preview|recap|press conference|media day|spring game|week \d+)\b|"
                      r"^(?:SEC|ACC|WAC|MAC|AAC|Big Ten|Big 12|Big East|Pac-12|Pac-10|Sun Belt|Mountain West|Conference USA|C-USA|Missouri Valley|Big Sky|"
                      r"Ivy League|Southland|SWAC|MEAC|CAA|Patriot League|Pioneer League|Big South|NEC|OVC|NSIC|GLIAC|Lone Star)(?: Conference)?$", re.I)
BOWL = re.compile(r"\bBowl$")
# role text that is a fragment of a sentence or a news line, not a title
BAD_ROLE = re.compile(r"\buniversity\b|^(?:present|current|well as\b|first-year\b|coach [a-z]+$|practice\b|and\b|serving\b|helping\b|one of\b)|"
                      r"\b(?:preview|recap|selected by|top assistant|nation['’]s|honorable mention|all-\w+)\b|\(coaches\b", re.I)
ROLE_WORD = re.compile(r"coach|coord|assistant|asst|analyst|quality|intern|fellow|director|graduate|\bga\b|backs|line|receivers|ends\b|quarterbacks|safeties|"
                       r"corner|secondary|special|nickel|defens|offens|recruit|strength|specialist|consult|scout|tight|volunteer|personnel|manager|"
                       r"operations|advis|chief|staff|kick|punt|return|edge|rush|game|perform|head|interim|projects|admin|\b(?:sqc|dsp|dev|qc)\b|"
                       r"linebackers|player|trainer|video|equipment|spec|\\b(?:iwr|orc|wr|rb|te|ol|dl|lb|db|cb|rc|hb|st)\\b", re.I)
NFL_NICK = {'ARI': 'Cardinals', 'ATL': 'Falcons', 'BAL': 'Ravens', 'BUF': 'Bills', 'CAR': 'Panthers', 'CHI': 'Bears', 'CIN': 'Bengals',
            'CLE': 'Browns', 'DAL': 'Cowboys', 'DEN': 'Broncos', 'DET': 'Lions', 'GB': 'Packers', 'HOU': 'Texans', 'IND': 'Colts',
            'JAX': 'Jaguars', 'KC': 'Chiefs', 'LV': 'Raiders', 'LAC': 'Chargers', 'LA': 'Rams', 'LAR': 'Rams', 'MIA': 'Dolphins',
            'MIN': 'Vikings', 'NE': 'Patriots', 'NO': 'Saints', 'NYG': 'Giants', 'NYJ': 'Jets', 'PHI': 'Eagles', 'PIT': 'Steelers',
            'SF': '49ers', 'SEA': 'Seahawks', 'TB': 'Buccaneers', 'TEN': 'Titans', 'WAS': 'Commanders'}
YEAR = r"(?:19|20)\d\d"
NOW = __import__('datetime').date.today().year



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
    r = html.unescape(str(r or '')).replace('\xa0', ' ')
    if BOWL.search(k):                       # "Hawaii Bowl" + "Hawaii (defensive line)": the school is in the role
        m = re.match(r'^\s*([A-Z][\w.&\' -]+?)\s*\((.+)\)\s*$', r)
        if not m:
            return None
        k, r = m.group(1), m.group(2)
    k = re.sub(r'^Italy national American$', 'Italy national team', k)
    if k == 'Washington Redskins / Football Team / Commanders':
        k = 'NFL:WAS'
    if not k or BAD_TEAM.search(k) or SENTENCE_TEAM.search(k) or NOT_TEAM.search(k) or len(k) > 70:
        return None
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
    r = re.sub(r"^\((.*)\)$", r"\1", r.strip())                                          # "(def assistant linebackers)"
    r = re.sub(r"\b(coach|coordinator|assistant)\s+[a-z]+(?: [a-z]+)?, [a-z]{2}\.?$", r"\1", r)                               # "... coach charlotte, nc"
    r = re.sub(r"^(?:tx|ca|fl|ga|nc|sc|al|la|ms|oh|pa|ny|va|tn|ky|mi|in|il) (?=\w)", '', r, flags=re.I)   # "Tx graduate assistant"
    r = re.sub(r"(?<=s)['’]s?(?=[\s/&,)]|$)", '', r)                                      # "wide receivers’s", "linebackers’ coach"
    r = re.sub(r'\s*/\s*(?:/\s*)+', ' / ', r)
    r = re.sub(r'\s+', ' ', r).strip(' ,;:-–—/')
    r = re.sub(r'(?<=\w{6})\.$', '', r)                                                  # a sentence's period, not "Asst."
    if re.search(rf'\b{YEAR}\b', r) or len(r) > 140 or BAD_ROLE.search(r) or re.search(r'—', r):
        return None
    if r and not ROLE_WORD.search(r):                                                     # "Chattanooga": a place, not a title
        r = ''
    r = re.sub(r'^[A-Z][a-z]+ family football (?=assistant)', '', r)
    # "Steelers' tight ends coach", "University of Tulsa's defensive coordinator": the team named in the title
    pm = re.match(r"^([A-Z][\w.&-]*(?: [\w.&-]+){0,3})['’]s? (?=\w)", r)
    possessive = bool(pm) and not ROLE_WORD.search(pm.group(1)) and pm.group(1) != 'Coaches'
    if possessive:
        r = r[pm.end():]
    if r:
        r = r[:1].upper() + r[1:]                       # endowed-chair names: "Balogh family football assistant coach ..."
    last = k.split()[-1].lower() if not k.startswith('NFL:') else NFL_NICK.get(k[4:], '').lower()
    if last and r.lower().startswith(last + ' ') and ROLE_WORD.search(r[len(last):]):
        r = r[len(last) + 1:]                                                              # "Eagles defensive coordinator"
    if r:
        r = r[:1].upper() + r[1:]
    return [k, a, b, r, pm.group(1).split()[-1] if possessive else None]


def tidy_career(rows, current=()):
    """current: the teams the coach is on now. A "Steelers' tight ends coach" line from bio prose is kept only for
    a team he is on now; elsewhere it usually describes another person ("worked under Falcons' offensive coordinator ...")."""
    out, seen = [], set()
    for row in rows:
        t = tidy_row(row)
        if t is None:
            continue
        *t, nick = t
        if nick:                             # the nickname in the title says which team it really was
            nick = nick.lower()
            team_nick = lambda key: (NFL_NICK.get(key[4:], '') + ' ' + key if key.startswith('NFL:') else key).lower()
            here = [c for c in current if nick in team_nick(c)]
            if here and t[0] not in here and (t[0].startswith('NFL:') or nick not in team_nick(t[0])):
                t[0] = here[0]               # "Eagles" read as Philadelphia when he coaches the UW-La Crosse Eagles
            elif nick not in team_nick(t[0]):
                continue                     # the line was about another team or person ("Conor Hughes' top assistant")
            elif t[0].startswith('NFL:') and current and t[0] not in current and (t[2] or t[1]) >= NOW:
                continue                     # says he is on that NFL staff now, but he isn't: a misread bio line
        key = (t[0], t[1], t[2], t[3].lower())
        if key not in seen:
            seen.add(key)
            out.append(t)
    return out
