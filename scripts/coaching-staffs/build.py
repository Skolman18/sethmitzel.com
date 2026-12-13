import os, json, re
import pathlib; B=str(pathlib.Path(__file__).parent)
NFL_TEAMS=['ARI','ATL','BAL','BUF','CAR','CHI','CIN','CLE','DAL','DEN','DET','GB','HOU','IND','JAX','KC','LAC','LAR','LV','MIA','MIN','NE','NO','NYG','NYJ','PHI','PIT','SEA','SF','TB','TEN','WAS']

# canonical roles: key, label, group
ROLES=[
 ('HC','Head Coach','top'),
 ('OC','Offensive Coordinator','coord'),('DC','Defensive Coordinator','coord'),('STC','Special Teams Coordinator','coord'),
 ('AHC','Assistant Head Coach','staff'),('ASSOC','Associate Head Coach','staff'),
 ('AOC','Assistant Offensive Coordinator','off'),('PGC','Passing Game Coordinator','off'),('RGC','Run Game Coordinator','off'),('PGS','Pass Game Specialist','off'),
 ('QB','Quarterbacks','off'),('AQB','Assistant Quarterbacks','off'),('RB','Running Backs','off'),('ARB','Assistant Running Backs','off'),
 ('WR','Wide Receivers','off'),('AWR','Assistant Wide Receivers','off'),('TE','Tight Ends','off'),('ATE','Assistant Tight Ends','off'),
 ('OL','Offensive Line','off'),('AOL','Assistant Offensive Line','off'),('SOA','Senior Offensive Assistant','off'),
 ('OQC','Offensive Quality Control','off'),('OAN','Offensive Analyst','off'),('OA','Offensive Assistant','off'),('OGA','Offensive Graduate Assistant','off'),
 ('ADC','Assistant Defensive Coordinator','def'),('DPGC','Defensive Passing Game Coordinator','def'),('DRGC','Defensive Run Game Coordinator','def'),
 ('DL','Defensive Line','def'),('DE','Defensive Ends','def'),('DT','Defensive Tackles','def'),('ADL','Assistant Defensive Line','def'),('EDGE','Outside Linebackers / Edge','def'),('AOLB','Assistant Outside Linebackers','def'),
 ('ILB','Inside Linebackers','def'),('LB','Linebackers','def'),('ALB','Assistant Linebackers','def'),
 ('DB','Defensive Backs / Secondary','def'),('CB','Cornerbacks','def'),('S','Safeties','def'),('NB','Nickels','def'),('ADB','Assistant Defensive Backs','def'),
 ('PRS','Pass Rush Specialist','def'),('SDA','Senior Defensive Assistant','def'),('DQC','Defensive Quality Control','def'),('DAN','Defensive Analyst','def'),
 ('DA','Defensive Assistant','def'),('DGA','Defensive Graduate Assistant','def'),
 ('AST','Assistant Special Teams','st'),('SSTA','Senior Special Teams Assistant','st'),('STQC','Special Teams Quality Control','st'),('STA','Special Teams Analyst','st'),
 ('SAHC','Senior Advisor to the Head Coach','staff'),('COS','Chief of Staff','staff'),('ATHC','Assistant to the Head Coach','staff'),
 ('GM','Game Management Coordinator','staff'),('STRAT','Football Strategy','staff'),('ANL','Football Analytics','staff'),('FAN','Football Analyst','staff'),
 ('SC','Head Strength & Conditioning','staff'),('ASC','Assistant Strength & Conditioning','staff'),('SP','Sports Performance','staff'),
 ('DEV','Coaching Development','staff'),('CA','Coaching Assistant','staff'),('FEL','Coaching Fellow','staff'),('GA','Graduate Assistant','staff'),
]
def guess(t):
    s=t.lower()
    first=s.split('/')[0].strip()
    def has(*w): return any(x in s for x in w)
    if 'head coach' == s or s.startswith('head coach'): return 'HC'
    if 'offensive coordinator' in s and 'assistant offensive' not in s: return 'OC'
    if 'defensive coordinator' in s and 'assistant defensive' not in s and 'pass' not in first: return 'DC'
    if re.search(r'(?<!assistant )special teams coordinator',s) and not s.startswith('senior assistant'): return 'STC'
    # head strength coach wins over a performance title in the same line
    if re.search(r'(?<!assistant )(?<!associate )head strength', s): return 'SC'
    # analysts and graduate assistants: which side of the ball, from the title's own words
    def side():
        if re.search(r'special teams', s): return 'st'
        if re.search(r'defens|linebacker|secondary|safet|corner|edge|defensive line|d-line|nickel|front', s): return 'def'
        if re.search(r'offens|quarterback|receiver|tight end|running back|offensive line|o-line|skill', s): return 'off'
        return ''
    if 'analyst' in s and 'analytics' not in s and 'quality control' not in first:
        return {'st': 'STA', 'def': 'DAN', 'off': 'OAN'}.get(side(), 'FAN')
    if re.search(r'graduate assistant|student assistant', s):
        return {'def': 'DGA', 'off': 'OGA'}.get(side(), 'GA')
    rules=[
     (('senior advisor to the head coach','advisor to the head coach'),'SAHC'),
     (('assistant to the head coach','head coach assistant'),'ATHC'),
     (('assistant offensive coordinator',),'AOC'),(('assistant defensive coordinator',),'ADC'),
     (('defensive run game specialist','defensive pass game specialist','defensive specialist'),'DA'),
     (('pass rush',),'PRS'),
     (('pass game specialist','passing game specialist','pass-game specialist'),'PGS'),
     (('chief of staff',),'COS'),(('fellow',),'FEL'),
     (('coaching development',),'DEV'),
     (('analytics','statistical analysis'),'ANL'),(('football strategy','strategist'),'STRAT'),
     (('assistant strength','strength & conditioning assistant','strength and conditioning assistant','assistant director of strength','assistant head strength','associate head strength','strength assistant'),'ASC'),
     (('head strength',),'SC'),
     (('sports performance','player performance','football performance','athletic performance','sports science','performance integration'),'SP'),
     (('strength',),'SC'),
     (('game management',),'GM'),
     (('special teams quality',),'STQC'),(('special teams analyst',),'STA'),(('senior special teams','senior assistant special teams','sr. assistant special teams'),'SSTA'),
     (('special teams','returner'),'AST'),
     (('defensive graduate assistant','graduate assistant - defense','graduate assistant (defense)','graduate assistant/defense','graduate assistant, defense','defensive student assistant'),'DGA'),
     (('offensive graduate assistant','graduate assistant - offense','graduate assistant (offense)','graduate assistant/offense','graduate assistant, offense','offensive student assistant'),'OGA'),
     (('graduate assistant','student assistant'),'GA'),
     (('defensive analyst','senior defensive analyst','analyst/defense','analyst, defense','senior analyst, defense'),'DAN'),
     (('offensive analyst','analyst/offense','analyst, offense','senior analyst, offense'),'OAN'),
     (('defensive quality',),'DQC'),(('offensive quality','quality control'),'OQC'),
     (('football analyst','senior analyst','analyst'),'FAN'),
     (('coaching assistant',),'CA'),
     (('assistant quarterback',),'AQB'),(('quarterback',),'QB'),
     (('assistant running',),'ARB'),(('running back',),'RB'),
     (('assistant wide','assistant inside rec'),'AWR'),(('wide receiver','inside receiver','inside wide'),'WR'),
     (('assistant tight',),'ATE'),(('tight end',),'TE'),
     (('assistant offensive line','offensive line assistant','offensive front'),'AOL'),(('offensive line','run game specialist - off'),'OL'),
     (('assistant defensive line','assistant dl','dl development'),'ADL'),(('defensive tackle','interior defensive line','interior defensive','d-tackle'),'DT'),(('defensive end',),'DE'),(('defensive line',),'DL'),
     (('assistant outside linebacker',),'AOLB'),(('outside linebacker','edge','rush end','leo','bucks','front seven'),'EDGE'),
     (('assistant linebacker','assistant inside linebacker','assistant outside'),'ALB'),(('inside linebacker',),'ILB'),(('linebacker',),'LB'),
     (('assistant defensive back','assistant secondary','assistant cornerback','assistant safeties'),'ADB'),
     (('nickel',),'NB'),(('cornerback',),'CB'),(('safet',),'S'),(('secondary','defensive back'),'DB'),
     (('senior defensive','defensive consultant'),'SDA'),(('senior offensive','offensive consultant','offensive specialist'),'SOA'),
     (('defensive pass','pass defense'),'DPGC'),(('defensive run',),'DRGC'),
     (('pass game','passing game','pass-game'),'PGC'),(('run game','running game'),'RGC'),
     (('associate head',),'ASSOC'),(('assistant head','deputy head'),'AHC'),
     (('defensive assistant','defense'),'DA'),(('offensive assistant','offense'),'OA'),
     (('specialist',),'OA'),
    ]
    # judge on first segment first, then whole
    for seg in (first, s):
        for keys,r in rules:
            if any(k in seg for k in keys): return r
    return 'OA'

def clean(t):
    t=t.strip()
    if t.count(')')>t.count('('): t=t.replace(')','').strip(' ,')   # "Assistant Director, Football)" from a cut-off "(Football)"
    if t.lower()=='football': t='Football Staff'
    t=re.sub(r'^(Linebacker|Wide Receiver|Running Back|Tight End|Quarterback|Safety|Cornerback)( Coach)?$',lambda m:{'Safety':'Safeties','Running Back':'Running Backs'}.get(m.group(1),m.group(1)+'s'),t)
    t=re.sub(r'\s*/\s*','/',t)
    t=re.sub(r'(?<!Head)\s+Coach$','',t,flags=re.I)
    return t[:1].upper()+t[1:]

import datetime as _dt
_d=_dt.date.today(); ASOF=f"{_d:%b}{'' if _d.month==5 else '.'} {_d.day}, {_d.year}".replace('Jun.','June').replace('Jul.','July').replace('Sep.','Sept.')
out={'asof':ASOF,'roles':[{'k':k,'n':n,'g':g} for k,n,g in ROLES],'nfl':{},'cfb':[],'former':[]}
for a in NFL_TEAMS:
    fn='LA' if a=='LAR' else a
    src=f'{B}/nfl/{"LAR" if a=="LAR" else a}.txt'
    rows=[]
    for l in open(src):
        if '|' not in l: continue
        n,t=[x.strip() for x in l.split('|',1)]
        t=clean(t)
        rows.append([n,t,guess(t)])
    out['nfl']['LA' if a=='LAR' else a]=rows

teams=[l.split('|') for l in open(f'{B}/cfb/teams.txt').read().splitlines()]
seen={}
for name,conf in teams:
    rows=[];vac=False
    for l in open(f'{B}/cfb/raw/{name}.txt'):
        l=l.strip()
        m=re.match(r'^(HC|OC|DC|ST):\s*(.*)$',l)
        if m:
            k,v=m.groups()
            if v=='-' or not v: continue
            if v=='VACANT': vac=True; continue
            label={'HC':'Head Coach','OC':'Offensive Coordinator','DC':'Defensive Coordinator','ST':'Special Teams Coordinator'}[k]
            ppl=[p.strip() for p in v.split('&')]
            for p in ppl:
                interim=' (interim)' in p; p=p.replace(' (interim)','')
                lab=label if len(ppl)==1 else 'Co-'+label
                if interim: lab+=' (interim)'
                rows.append([p,lab,{'HC':'HC','OC':'OC','DC':'DC','ST':'STC'}[k]])
        elif '|' in l:
            n,t=[x.strip() for x in l.split('|',1)]
            t=clean(t); rows.append([n,t,guess(t)])
    # merge duplicate person within team (e.g. ST coord also CB coach)
    merged={}
    for n,t,r in rows:
        if n in merged: merged[n][1]+=' & '+t
        else: merged[n]=[n,t,r]
    rows=list(merged.values())
    if not rows: continue   # a school just added, not read from its site yet
    out['cfb'].append({'t':name,'c':conf,'vac':vac,'s':rows})

# cross-team duplicates in college: keep the coordinator/HC instance
pri={'HC':0,'OC':1,'DC':1,'STC':1}
where={}
for ti,tm in enumerate(out['cfb']):
    for i,(n,t,r) in enumerate(tm['s']):
        where.setdefault(n,[]).append((pri.get(r,5),ti,i))
drop=set()
for n,lst in where.items():
    if len(lst)>1 and n in ('Tim Beck','Matt Barnes','Sean Cronin','Marcus Woodson'):
        lst.sort(); 
        for _,ti,i in lst[1:]: drop.add((ti,i))
        print('dup',n,[out['cfb'][ti]['t'] for _,ti,_ in lst])
for ti,tm in enumerate(out['cfb']):
    tm['s']=[x for i,x in enumerate(tm['s']) if (ti,i) not in drop]

out['former']=[[n,j,r] for n,j,r in json.load(open(f'{B}/former.json'))]
# Coaches who left an NFL staff (fired, or dropped off the team page) join the Former bank,
# newest first, until they show up on another NFL or college staff.
NICK={'ARI':'Cardinals','ATL':'Falcons','BAL':'Ravens','BUF':'Bills','CAR':'Panthers','CHI':'Bears','CIN':'Bengals','CLE':'Browns','DAL':'Cowboys','DEN':'Broncos',
 'DET':'Lions','GB':'Packers','HOU':'Texans','IND':'Colts','JAX':'Jaguars','KC':'Chiefs','LAC':'Chargers','LAR':'Rams','LA':'Rams','LV':'Raiders','MIA':'Dolphins',
 'MIN':'Vikings','NE':'Patriots','NO':'Saints','NYG':'Giants','NYJ':'Jets','PHI':'Eagles','PIT':'Steelers','SEA':'Seahawks','SF':'49ers','TB':'Buccaneers','TEN':'Titans','WAS':'Commanders'}
on_staff={n for v in out['nfl'].values() for n,_,_ in v}|{n for tm in out['cfb'] for n,_,_ in tm['s']}
have={n for n,_,_ in out['former']}
_ch=json.load(open(f'{B}/nfl-changes.json')) if os.path.exists(f'{B}/nfl-changes.json') else {}
_dep=[dict(x,fired=True) for x in _ch.get('fired',[])]+(json.load(open(f'{B}/departed.json')) if os.path.exists(f'{B}/departed.json') else [])
_dep.sort(key=lambda x:x['when'],reverse=True)
for x in _dep:
    n=x['n']
    if n in on_staff or n in have: continue
    t=clean(x['t']); d=_dt.date.fromisoformat(x['when'])
    when=f"{d:%b}{'' if d.month==5 else '.'} {d.year}".replace('Jun.','June').replace('Jul.','July').replace('Sep.','Sept.')
    note=x.get('note') or f"Former {NICK.get(x['team'],x['team'])} {t.lower()}; {'fired' if x.get('fired') else 'left the staff'} {when}"
    out['former'].append([n,note,x.get('r') or guess(t)])
    have.add(n)
out['hot']=json.load(open(f'{B}/hot.json'))
json.dump(out,open(str(pathlib.Path(__file__).parents[2]/'coaching-staffs.json'),'w'),separators=(',',':'),ensure_ascii=False)
print('nfl',sum(len(v) for v in out['nfl'].values()),'cfb',sum(len(t['s']) for t in out['cfb']),'former',len(out['former']))
from collections import Counter
print(Counter(r for v in out['nfl'].values() for _,_,r in v).most_common())
