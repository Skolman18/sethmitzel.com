// Both builders resolve the same roster identities and season spans.
// This classic script is also imported by the Architect directory module.
(() => {
  const yearOf = d => Number(d.asof?.match(/20\d\d/)?.[0]) || new Date().getFullYear();
  const signature = s => s.toLowerCase().replace(/\bcoach\b/g,'').split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ');
  function teamLabel(team,from,to,fallback){
    const names={
      'NFL:LA':[[1994,'Los Angeles Rams'],[2015,'St. Louis Rams']],
      'NFL:LAC':[[2016,'San Diego Chargers']],
      'NFL:LV':[[1981,'Oakland Raiders'],[1994,'Los Angeles Raiders'],[2019,'Oakland Raiders']],
      'NFL:WAS':[[2019,'Washington Redskins'],[2021,'Washington Football Team']],
      'NFL:ARI':[[1987,'St. Louis Cardinals'],[1993,'Phoenix Cardinals']],
      'NFL:IND':[[1983,'Baltimore Colts']],
      'NFL:TEN':[[1996,'Houston Oilers'],[1998,'Tennessee Oilers']]
    };
    if(!names[team])return fallback;
    const out=[];
    let start=from;
    for(const [end,label] of names[team]){
      if(start<=end)out.push(label);
      start=Math.max(start,end+1);
      if(start>to)break;
    }
    if(start<=to)out.push(fallback);
    return [...new Set(out)].join(' / ');
  }
  // Not football jobs: bowl games, conferences and honors a bio's awards table lists, and other sports
  const NOT_JOB_ORG=/\bBowl\b|\b(baseball|basketball|softball|track|soccer|hockey|lacrosse|wrestling|volleyball|golf|swimming|tennis)\b|^(WAC|SEC|ACC|Big Ten|Big 12|Pac-12|Mountain West|Sun Belt|MAC|Conference USA|C-USA|AAC|Big Sky|MVFC|CAA|SoCon|Ivy League|Patriot League)$/i;
  const NOT_JOB_ROLE=/\((?:coaches|all-|ap|hm)\b|\bcoaches (?:1st|2nd|3rd|hm)\b|honorable mention|all-(?:conference|american|pac|big|sec|acc)/i;
  function seasons(rows){
    const years=new Set();
    for(const [,a,b] of rows)for(let y=a;y<=b;y++)years.add(y);
    return years.size;
  }
  function index(d,h={},sources={}){
    const year=yearOf(d), teams=new Map(), cache=new Map();
    function add(t,rows){
      for(const [name] of rows){
        if(!teams.has(name))teams.set(name,new Set());
        teams.get(name).add(t);
      }
    }
    for(const [a,rows] of Object.entries(d.nfl))add('NFL:'+a,rows);
    d.cfb.forEach(tm=>add(tm.t,tm.s)); add('Former',d.former);
    return function record(n,t,title){
      t=t||'Former';
      const id=t+'|'+n;
      if(cache.has(id))return cache.get(id);
      const active=t!=='Former', raw=h.careers?.[n]||[];
      const shared=teams.get(n)?.size>1;
      // A name alone cannot disambiguate two roster entries.
      const exact=shared?[...teams.get(n)].filter(k=>raw.some(([org,,b])=>org===k&&b>=year)): [];
      const excluded=h.namesakes?.[n]||[];
      const ambiguous=excluded.includes(t)||(shared&&!(excluded.length&&!active)&&!(exact.length===1&&exact[0]===t));
      const scopedFirst=sources.stops?.[t+'|'+n]||[];
      // A hand-researched career replaces one read automatically from a team bio page (Wikipedia careers still merge).
      const src=ambiguous?[]:scopedFirst.length&&h.bios?.[n]?[]:raw;
      const incoming=src.filter(([,a])=>Number.isInteger(a)&&a>year&&a<=year+1);
      const next=incoming.find(([k])=>k===t);
      const scoped=sources.stops?.[id]||[];
      const club=sources.links?.[id];
      const rows=[];
      const rejected=sources.omit?.[id]||[];
      const history=src.filter(row=>!rejected.some(bad=>bad.every((x,i)=>row[i]===x)));
      for(let [org,a,b,role] of [...history,...scoped]){
        if(!org||org==='NFL'||!Number.isInteger(a)||!Number.isInteger(b)||a<1900||a>b||a>year||/coach|coordinator|assistant|graduate|analyst|quality control/i.test(org)||NOT_JOB_ORG.test(org)||NOT_JOB_ROLE.test(role||''))continue;
        role=(sources.titles?.[role]||role||'').replace(/\s*\(\d{4}[-–]\d{2,4}$/,'').trim();
        b=Math.min(year,b);
        if(active&&org===t&&b===year&&!next){
          if(!role||signature(role)===signature(title))role=title;
          else if(!/interim|offseason/i.test(role))b--;
        }
        if(a<=b)rows.push([org,a,b,role]);
      }
      if(active&&!next)rows.push([t,year,year,title]);
      rows.sort((x,y)=>x[1]-y[1]||x[2]-y[2]);
      const merged=[];
      for(const item of rows){
        const [k,a,b,r]=item;
        const last=merged.find(s=>s[0]===k&&signature(s[3])===signature(r)&&a<=s[2]+1);
        if(last){last[2]=Math.max(b,last[2]);if(b===year)last[3]=r}
        else merged.push(item);
      }
      // Preserve promotions in the same season. Suppress a less specific
      // duplicate only when the other row explicitly includes that title.
      const distinct=merged.filter(([k,a,b,r])=>!merged.some(([u,x,y,s])=>
        u===k&&a===x&&b===y&&s!==r&&!(active&&k===t&&b===year&&r===title)&&
        (!r&&s||r==='Assistant'&&/assistant/i.test(s)&&s.length>r.length||
        s.split(/\s*[&/]\s*/).some(part=>signature(part)===signature(r)&&part!==s))));
      const current=x=>active&&x[0]===t&&x[2]===year&&x[3]===title;
      distinct.sort((x,y)=>Number(current(y))-Number(current(x))||y[2]-x[2]||y[1]-x[1]);
      const wiki=!ambiguous&&h.pages?.[n], bio=!ambiguous&&h.bios?.[n];
      const links=[];
      if(club&&/^https:\/\//.test(club))links.push([active?'Team bio':club.includes('wikipedia.org')?'Wikipedia':'Roster record',club]);
      if(bio&&bio!==club&&/^https?:\/\//i.test(bio))links.push([bio.includes('grokipedia')?'Grokipedia':'Team bio',bio]);
      if(wiki)links.push(['Wikipedia','https://en.wikipedia.org/wiki/'+encodeURIComponent(wiki.replace(/ /g,'_'))]);
      const prior=distinct.some(([,a])=>a<year);
      const note=!h.built&&!h.careers?.[n]&&!scoped.length?'Career index unavailable. Refresh to retry.':ambiguous?'Shared name. Unmatched history withheld.':
        !prior?'Earlier roles not confirmed.': 'Recorded seasons only. Gaps may remain.';
      const record={evidence:[...history,...scoped].filter(([,a,b])=>a<=b&&b<=year),rows:distinct,links,ambiguous,next,incoming,note,year,count:seasons(distinct)};
      cache.set(id,record);return record;
    };
  }
  const roleNames = {
    PGC:'Offensive Pass Game Coordinator', DPGC:'Defensive Pass Game Coordinator',
    RGC:'Offensive Run Game Coordinator', DRGC:'Defensive Run Game Coordinator',
    DB:'Defensive Backs Coach', UPGC:'Pass Game Coordinator · confirm unit',
    URGC:'Run Game Coordinator · confirm unit'
  };
  function roles(list){
    const out=list.map(r=>roleNames[r.k]?{...r,n:roleNames[r.k]}:r);
    for(const k of ['UPGC','URGC'])if(!out.some(r=>r.k===k))out.push({k,n:roleNames[k],g:'staff'});
    return out;
  }
  const isGame=r=>/^[UD]?[PR]GC$/.test(r);
  const gameType=title=>/\bpass(ing)?[ -]game[ -]co(ordinator|ord)\b/i.test(title)?'PGC':
    /\brun(ning)?[ -]game[ -]co(ordinator|ord)\b/i.test(title)?'RGC':'';
  function signal(title){
    const d=/\b(def|defen[cs]\w*|safet(y|ies)|corner(back)?s?|secondary|linebackers?|nickels?|pass rush|edges?|DBs?|CBs?|LBs?|OLBs?|ILBs?|DL|DE|DC)\b/i.test(title);
    const o=/\b(off|offen[cs]\w*|quarterbacks?|receivers?|tight ends?|running backs?|wideouts?|fullbacks?|QBs?|WRs?|TEs?|RBs?|OL|OC)\b/i.test(title);
    return d===o?'':d?'D':'O';
  }
  function resolve(r,title,history=[]){
    const kind=isGame(r)?r.slice(-3):gameType(title);
    if(!kind)return null;
    const found=(side,reason)=>({code:(side==='O'?'':side)+kind,reason});
    const explicit=signal(title);
    if(explicit)return found(explicit,'Current duties');
    if(r==='DPGC'||r==='DRGC')return found('D','Listed defensive role');
    // Start with the newest documented unit job, including more specific
    // versions of the current role in the source career. Ties stay unresolved.
    const evidence=history.filter(x=>signal(x[3])&&!/offseason/i.test(x[3])).sort((a,b)=>b[2]-a[2]||b[1]-a[1]);
    if(evidence.length){
      const [org,a,b,job]=evidence[0],side=signal(job);
      if(!evidence.some(x=>x[2]===b&&signal(x[3])!==side))
        return found(side,'Inferred from '+job+' · '+org.replace(/^NFL:/,'')+' '+(a===b?a:a+'–'+b));
    }
    return found('U','No clear unit in the title or career. Choose offense or defense when assigning.');
  }
  function describe(c){
    return c.game?roleNames[c.game.code]+' · '+c.game.reason:'';
  }
  function keywords(c){
    const tokens=[];
    if(c.game){
      const label=roleNames[c.game.code];
      tokens.push(label,label.replace('Pass ','Passing ').replace('Run ','Running '),c.game.code);
    }
    if(['DB','ADB','CB','S','NB'].includes(c.r)||/\bsecondary\b|defensive backs?/i.test(c.t))
      tokens.push('DB Defensive Backs Coach secondary');
    return tokens.join(' ');
  }
  globalThis.CoachHistory={index,yearOf,seasons,teamLabel,roles,resolve,roleNames,isGame,gameType,describe,keywords};
})();
