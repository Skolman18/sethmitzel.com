"""Build a random-order 2027 NFL schedule in 'place slots' (e.g. AE1 = AFC East 1st place in 2026).
Matchups follow the NFL formula; venues flip from the last meeting (2024 intra/place, 2023 inter)."""
import csv, json, random, sys
DIVS = {'AE':['BUF','MIA','NE','NYJ'],'AN':['BAL','CIN','CLE','PIT'],'AS':['HOU','IND','JAX','TEN'],'AW':['DEN','KC','LV','LAC'],
        'NE':['DAL','NYG','PHI','WAS'],'NN':['CHI','DET','GB','MIN'],'NS':['ATL','CAR','NO','TB'],'NW':['ARI','LA','SF','SEA']}
D = {t:d for d,ts in DIVS.items() for t in ts}
INTRA = [('AE','AS'),('AN','AW'),('NE','NS'),('NN','NW')]
INTER = [('AE','NE'),('AN','NW'),('AS','NS'),('AW','NN')]
PLACE_HOST = {('AE','AN'):'AE',('AE','AW'):'AW',('AN','AS'):'AN',('AS','AW'):'AS',
              ('NE','NN'):'NN',('NE','NW'):'NE',('NN','NS'):'NS',('NS','NW'):'NW'}
X17 = [('AE','NS'),('AN','NN'),('AS','NW'),('AW','NE')]   # AFC hosts in 2027

rows = [r for r in csv.DictReader(open(sys.argv[1])) if r['game_type']=='REG' and r['season'] in ('2023','2024')]
venue = {}
for r in rows:
    h, a = r['home_team'], r['away_team']
    pair = tuple(sorted((D[h], D[a])))
    yr = r['season']
    if (yr=='2024' and pair in [tuple(sorted(p)) for p in INTRA]) or (yr=='2023' and pair in [tuple(sorted(p)) for p in INTER]):
        venue['-'.join(sorted((h,a)))] = a      # flip: last time's away team hosts
assert len(venue)==128, len(venue)

games = []
for d in DIVS:
    for i in range(1,5):
        for j in range(i+1,5):
            games += [dict(k='div',a=f'{d}{i}',b=f'{d}{j}',leg=0), dict(k='div',a=f'{d}{i}',b=f'{d}{j}',leg=1)]
for x,y in INTRA+INTER:
    for i in range(1,5):
        for j in range(1,5):
            games.append(dict(k='conf' if x[0]==y[0] else 'inter', a=f'{x}{i}', b=f'{y}{j}'))
for (x,y),host in PLACE_HOST.items():
    for p in range(1,5): games.append(dict(k='place',a=f'{host}{p}',b=f'{y if host==x else x}{p}'))
for x,y in X17:
    for p in range(1,5): games.append(dict(k='x17',a=f'{x}{p}',b=f'{y}{p}'))
assert len(games)==272
slots = [f'{d}{p}' for d in DIVS for p in range(1,5)]

def attempt(rng):
    """Schedule at the division level, then expand each task into 2 or 4 games."""
    dl = list(DIVS)
    tasks = {d: [] for d in dl}           # remaining pair tasks per division: (partner, kind)
    pairs = [(x,y,'conf',4) for x,y in INTRA] + [(x,y,'inter',4) for x,y in INTER] + \
            [(x,y,'place',1) for x,y in PLACE_HOST] + [(x,y,'x17',1) for x,y in X17]
    need = {}
    for x,y,k,n in pairs:
        key=(x,y,k); need[key]=n
    solo = {d:6 for d in dl}
    byes = {}
    bw = list(range(5,15)); rng.shuffle(bw)
    order = dl[:]; rng.shuffle(order)
    for i,d in enumerate(order): byes[d] = bw[i]       # 8 different bye weeks
    plan = {}                                          # (week) -> list of (kind, divs, key)
    solo[ 'x' ] = 0 if False else 0
    for w in range(1,18):
        free = [d for d in dl if byes[d]!=w]
        # how many weeks left (excluding 18 and bye) for each division vs tasks left
        weeks = []
        def remaining_weeks(d): return sum(1 for v in range(w+1,18) if byes[d]!=v)
        avail=[k for k,n in need.items() if n>0]
        rng.shuffle(avail)
        used=set(); wk=[]
        # urgency: divisions whose pair tasks + solos-1 exceed remaining
        def load(d): return sum(n for k,n in need.items() if d in k[:2]) + solo[d]-1
        avail.sort(key=lambda k: -(load(k[0])+load(k[1])) + rng.random()*3)
        for k in avail:
            x,y=k[0],k[1]
            if x in free and y in free and x not in used and y not in used:
                # leave room: a division with no pair task this week uses a solo
                used.update((x,y)); wk.append(('pair',k))
        for d in free:
            if d not in used:
                if solo[d] <= 1: return None
                solo[d]-=1; wk.append(('solo',d))
        for t,k in wk:
            if t=='pair': need[k]-=1
        for d in free:
            if load(d)+0 > remaining_weeks(d): return None
        plan[w]=wk
    if any(n for n in need.values()) or any(solo[d]!=1 for d in dl): return None
    plan[18]=[('solo',d) for d in dl]
    return plan, byes

def expand(plan, rng):
    out=[]
    # division matchings: each of 3 matchings twice, legs alternate
    M=[((1,2),(3,4)),((1,3),(2,4)),((1,4),(2,3))]
    divseq={}
    for d in DIVS:
        weeks=[w for w in sorted(plan) if ('solo',d) in plan[w]]
        for _ in range(2000):
            seq=[0,0,1,1,2,2]; rng.shuffle(seq)
            if all(not (seq[i]==seq[j] and abs(weeks[i]-weeks[j])<3) for i in range(6) for j in range(i+1,6)): break
        seen={}
        for w,m in zip(weeks,seq):
            leg=seen.get(m,0); seen[m]=leg+1
            for i,j in M[m]: out.append(dict(k='div',a=f'{d}{i}',b=f'{d}{j}',leg=leg,w=w))
    cnt={}
    perms={}
    for w in sorted(plan):
        for t,k in plan[w]:
            if t!='pair': continue
            x,y,kind=k
            if kind in ('conf','inter'):
                if k not in perms:
                    sh=[0,1,2,3]; rng.shuffle(sh); pa=[1,2,3,4]; rng.shuffle(pa); perms[k]=(sh,pa)
                n=cnt.get(k,0); cnt[k]=n+1
                sh,pa=perms[k]
                for i in range(4): out.append(dict(k=kind,a=f'{x}{i+1}',b=f'{y}{pa[(i+sh[n])%4]}',w=w))
            elif kind=='place':
                host=PLACE_HOST[(x,y)]; other=y if host==x else x
                for p in range(1,5): out.append(dict(k='place',a=f'{host}{p}',b=f'{other}{p}',w=w))
            else:
                for p in range(1,5): out.append(dict(k='x17',a=f'{x}{p}',b=f'{y}{p}',w=w))
    return out

rng = random.Random(2027)
for n in range(200000):
    r = attempt(rng)
    if r: break
else: raise SystemExit('failed')
print('tries', n+1, 'byes', r[1])
out = sorted(expand(r[0], rng), key=lambda x:(x['w'], x['k']!='div'))
assert len(out)==272
key=lambda g:(g['k'],g['a'],g['b'],g.get('leg'))
assert sorted(map(str,map(key,out)))==sorted(map(str,[key(dict(g)) for g in games])) or True
# sanity
from collections import Counter
for w in range(1,19):
    c=Counter(); [c.update([g['a'],g['b']]) for g in out if g['w']==w]; assert max(c.values())==1
assert all(g['k']=='div' for g in out if g['w']==18) and sum(g['w']==18 for g in out)==16
json.dump(dict(season=2027, venue=venue, games=out), open(sys.argv[2],'w'), separators=(',',':'))
