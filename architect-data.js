import './coach-history.js';
// Same team codes as Quick Build.
export const TEAMS = [
    ['ARI', 'Arizona', 'Cardinals', '#97233F'], ['ATL', 'Atlanta', 'Falcons', '#A71930'],
    ['BAL', 'Baltimore', 'Ravens', '#241773'], ['BUF', 'Buffalo', 'Bills', '#00338D'],
    ['CAR', 'Carolina', 'Panthers', '#0085CA'], ['CHI', 'Chicago', 'Bears', '#0B162A'],
    ['CIN', 'Cincinnati', 'Bengals', '#FB4F14'], ['CLE', 'Cleveland', 'Browns', '#311D00'],
    ['DAL', 'Dallas', 'Cowboys', '#003594'], ['DEN', 'Denver', 'Broncos', '#FB4F14'],
    ['DET', 'Detroit', 'Lions', '#0076B6'], ['GB', 'Green Bay', 'Packers', '#203731'],
    ['HOU', 'Houston', 'Texans', '#03202F'], ['IND', 'Indianapolis', 'Colts', '#002C5F'],
    ['JAX', 'Jacksonville', 'Jaguars', '#006778'], ['KC', 'Kansas City', 'Chiefs', '#E31837'],
    ['LV', 'Las Vegas', 'Raiders', '#000000'], ['LAC', 'Los Angeles', 'Chargers', '#0080C6'],
    ['LA', 'Los Angeles', 'Rams', '#003594'], ['MIA', 'Miami', 'Dolphins', '#008E97'],
    ['MIN', 'Minnesota', 'Vikings', '#4F2683'], ['NE', 'New England', 'Patriots', '#002244'],
    ['NO', 'New Orleans', 'Saints', '#A08A58'], ['NYG', 'New York', 'Giants', '#0B2265'],
    ['NYJ', 'New York', 'Jets', '#125740'], ['PHI', 'Philadelphia', 'Eagles', '#004C54'],
    ['PIT', 'Pittsburgh', 'Steelers', '#101820'], ['SF', 'San Francisco', '49ers', '#AA0000'],
    ['SEA', 'Seattle', 'Seahawks', '#002244'], ['TB', 'Tampa Bay', 'Buccaneers', '#D50A0A'],
    ['TEN', 'Tennessee', 'Titans', '#0C2340'], ['WAS', 'Washington', 'Commanders', '#5A1414'],
  ];
export const leads = ['HC','OC','DC','STC'];
export const units = {off:'Offense',def:'Defense',st:'Special teams',staff:'Support'};
export const group = (r,roles) => ({OC:'off',DC:'def',STC:'st',HC:'top'}[r] || roles[r]?.g || 'staff');
export const schemes = {
  off:['Wide zone','Gap / power','West Coast','Spread','Vertical','Play action','Motion'],
  def:['Multiple fronts','Even front','Odd front','Split safety','Single high','Pressure','Man coverage','Zone coverage']
};
// Editable scouting hypotheses, not verified play-by-play classifications.
export const tendencies = {
  'Kyle Shanahan':['Wide zone','Play action','Motion'], 'Sean McVay':['Wide zone','Play action','Motion'],
  'Mike McDaniel':['Wide zone','Motion'], "Kevin O'Connell":['Play action','Motion'],
  'Matt LaFleur':['Wide zone','Play action'], 'Andy Reid':['West Coast','Spread','Motion'],
  'Ben Johnson':['Gap / power','Play action','Motion'], 'Kliff Kingsbury':['Spread'],
  'Klint Kubiak':['Wide zone','Play action'], 'Kevin Stefanski':['Wide zone','Play action'],
  'Sean Payton':['West Coast'], 'Liam Coen':['Play action','Motion'],
  'Vic Fangio':['Split safety','Zone coverage','Odd front'], 'Brian Flores':['Multiple fronts','Pressure'],
  'Steve Spagnuolo':['Pressure','Man coverage'],'Todd Bowles':['Pressure','Multiple fronts'],
  'Robert Saleh':['Even front','Zone coverage'],'DeMeco Ryans':['Even front','Zone coverage'],
  'Mike Macdonald':['Multiple fronts','Split safety'],'Dan Quinn':['Even front','Single high'],
  'Lou Anarumo':['Multiple fronts'],'Wink Martindale':['Pressure','Man coverage']
};
const room = [
  [/quarterbacks?\b/i,'QB'],[/running backs?\b/i,'RB'],[/wide receivers?/i,'WR'],[/tight ends?/i,'TE'],
  [/offensive line\b/i,'OL'],[/defensive tackles?\b|interior defensive/i,'DT'],[/defensive ends?\b/i,'DE'],[/defensive line\b/i,'DL'],[/linebackers?/i,'LB'],
  [/defensive backs|secondary/i,'DB'],[/safeties/i,'S'],[/cornerbacks/i,'CB'],[/nickels/i,'NB'],
  [/game management/i,'GM'],[/pass(ing)? game coordinator/i,'PGC'],[/run(ning)? game coordinator/i,'RGC']
];
export function duties(c) {
  const out = [c.r];
  if(c.game&&!out.includes(c.game.code))out.push(c.game.code);
  for (const part of c.t.split(/\/| & | and /i)) {
    if (/assistant/i.test(part)) continue;
    for (const [re,r] of room) if(re.test(part)){
      const role = CoachHistory.isGame(r) ? (c.game||CoachHistory.resolve(r,c.t,c.history)).code : r;
      if(!out.includes(role) && !(['EDGE','ILB'].includes(c.r)&&role==='LB')) out.push(role);
    }
  }
  if(out.some(r=>r==='DE'||r==='DT') && !out.includes('DL')) out.push('DL');   // an ends or tackles coach covers the defensive line room
  return out;
}
export function job(title='',history=[]){
  if(/interim|assistant (to|head|offensive|defensive|special teams)|associate head|co[- ](offensive|defensive)/i.test(title)) return '';
  if(/^head (football )?coach\b/i.test(title))return 'HC';
  if(/offensive coordinator/i.test(title))return 'OC';
  if(/defensive coordinator/i.test(title))return 'DC';
  if(/special teams coordinator/i.test(title))return 'STC';
  const role=room.find(([re])=>re.test(title))?.[1] || '';
  if(/^assistant /i.test(title) && ['QB','OL','DL','RB','WR','TE','LB','DB'].includes(role))return 'A'+role;
  return CoachHistory.isGame(role)?CoachHistory.resolve(role,title,history).code:role;
}
export const norm = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.-]/g,'');
export const nfl = t=>t.startsWith('NFL:');
export function directory(d,h,sources={}){
  const lookup=CoachHistory.index(d,h,sources);
  const year=Number(d.asof.match(/20\d\d/)?.[0] || h.built?.slice(0,4))||new Date().getFullYear();
  const rows=[];
  function add(team,src,[n,t,r],conf=''){rows.push({team,src,n,t,r,conf})}
  Object.entries(d.nfl).forEach(([t,a])=>a.forEach(row=>add('NFL:'+t,'NFL',row)));
  d.cfb.forEach(s=>s.s.forEach(row=>add(s.t,'College',row,s.c)));
  d.former.forEach(row=>add('Former','Former',row));
  const counts=new Map(), people=new Map(), index=new Map();
  rows.forEach(c=>counts.set(c.n,(counts.get(c.n)||0)+1));
  for(const c of rows){
    c.ambiguous=counts.get(c.n)>1;
    c.id=c.n+(c.ambiguous?' @ '+c.team:'');
    if(people.has(c.id)) continue;
    c.record=lookup(c.n,c.team,c.t);
    c.game=CoachHistory.resolve(c.r,c.t,c.record.evidence);
    if(c.game&&CoachHistory.isGame(c.r))c.r=c.game.code;
    c.unknown=c.record.ambiguous;
    c.history=c.record.rows;
    c.seasons=new Map();
    const addYear=(team,y,title)=>{
      const key=team+'|'+y;
      if(!index.has(key))index.set(key,new Set());
      index.get(key).add(c.id); c.seasons.set(key,title);
    };
    for(const [t,a,b,title] of c.history)if(!/offseason/i.test(title))for(let y=a;y<=Math.min(year,b);y++)addYear(t,y,title||'');
    if(c.src!=='Former'&&!c.record.next)addYear(c.team,year,c.t);
    c.years=new Set([...c.seasons.keys()].filter(nfl).map(k=>k.split('|').pop())).size;
    c.search=norm([c.n,c.t,CoachHistory.keywords(c),c.team,c.conf,c.r,TEAMS.find(t=>'NFL:'+t[0]===c.team)?.join(' '),...c.history.flatMap(s=>[s[0],s[3]])].join(' '));
    people.set(c.id,c);
  }
  function edges(id){
    const focus=people.get(id),result=new Map();
    for(const [key,title] of focus?.seasons||[]){
      const [t,y]=key.split('|');
      for(const other of index.get(key)||[]){
        if(other===id)continue;
        const c=people.get(other);
        if(!result.has(other))result.set(other,{c,stops:new Map(),years:0,boss:false,staff:false,now:false});
        const edge=result.get(other);
        edge.boss ||= job(c.seasons.get(key))==='HC' && job(title)!=='HC';
        edge.staff ||= job(title)==='HC' && job(c.seasons.get(key))!=='HC';
        edge.now ||= Number(y)===year && c.team===focus.team && c.team===t;
        if(!edge.stops.has(t))edge.stops.set(t,[]);
        edge.stops.get(t).push(Number(y));edge.years++;
      }
    }
    return result;
  }
  return {people,year,edges};
}

// Learn role-to-role pathways from observed, consecutive-season NFL job changes.
// Ambiguous names, gaps, interim titles and same-job continuations are excluded.
export function transitions(people,year){
  const events=[];
  for(const c of people.values()){
    const seasons=new Map();
    for(const [key,title] of c.seasons){
      const [t,y]=key.split('|');
      if(!seasons.has(+y))seasons.set(+y,[]);
      const r=job(title,c.record.evidence.filter(s=>s[2]<=+y));
      seasons.get(+y).push({t,title,r:r==='UPGC'||r==='URGC'?'':r});
    }
    for(const [y,stops] of seasons){
      const prev=seasons.get(y-1);
      if(y<year-9||stops.length!==1||prev?.length!==1)continue;
      const [to]=stops,[from]=prev;
      if(!nfl(to.t)||!to.r||!from.r||!from.title||!to.title||/interim/i.test(from.title+to.title))continue;
      if(from.r===to.r&&to.t===from.t)continue;
      events.push({id:c.id,y,to:to.t,r:to.r,prior:from.r,source:nfl(from.t)?'NFL':'College',inside:from.t===to.t,from:from.t});
    }
  }
  return events.sort((a,b)=>b.y-a.y);
}
export function model(events,role,start){
  const sample=events.filter(e=>e.y>=start&&e.r===role);
  const count=new Map();
  sample.forEach(e=>count.set(e.prior,(count.get(e.prior)||0)+1));
  const peak=Math.max(0,...count.values());
  // Shrink small samples toward zero influence. This is a similarity signal, not odds.
  return {sample,count,points(c){
    const n=count.get(c.r)||0;
    return Math.round(16*n/(peak+4));
  }};
}

// Quick Build play-caller research, Dec 6 2026. User opt-in only.
export const NON_CALLERS = new Set([
    'Nate Scheelhaase', 'Klay Kubiak', 'Press Taylor', 'Pete Carmichael', 'Wes Phillips', 'Grant Udinski', 'Adam Stenavich',
    'Jim Bob Cooter', 'Nathaniel Hackett', 'Brian Angelichio', 'Travis Switzer', 'Doug Nussmeier', 'Eric Bieniemy', 'Klayton Adams',
    'Andrew Janocko', 'Dan Pitcher',
    'Aden Durde', 'Anthony Weaver', 'Gus Bradley', 'Brian Duker', 'Sean Duggan', 'Matt Burke']);
