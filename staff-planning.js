// Local scenarios keep stable identities across copies, reorders and team switches.
export const uid=()=>globalThis.crypto.randomUUID();
export const clone=x=>JSON.parse(JSON.stringify(x));
const equal=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
export function normalize(db){
  db??={teams:{},evaluations:{}};
  db.moves??=[];
  for(const [t,b] of Object.entries(db.teams))b.plans.forEach((p,i)=>p.uid??='legacy-'+t+'-'+i);
  return db;
}
export class StaleEdit extends Error{}
// Apply only the changes made by this tab. Never replace an independently edited staff.
export function reconcile(before,next,disk,keepBoth=false){
  const out=clone(disk);
  out.team=next.team;
  for(const [t,book] of Object.entries(next.teams)){
    const base=before.teams[t]?.plans||[],local=book.plans;
    const dest=out.teams[t]??={plans:[],active:0};
    let current=local[book.active]?.uid;
    for(const old of base){
      if(local.some(p=>p.uid===old.uid))continue;
      const i=dest.plans.findIndex(p=>p.uid===old.uid);
      if(i<0)continue;
      if(equal(dest.plans[i],old))dest.plans.splice(i,1);
      else if(!keepBoth)throw new StaleEdit();
    }
    for(const p of local){
      const old=base.find(x=>x.uid===p.uid);
      if(equal(old,p))continue;
      const i=dest.plans.findIndex(x=>x.uid===p.uid);
      if(!equal(old,dest.plans[i])){
        if(!keepBoth)throw new StaleEdit();
        const id=uid();
        dest.plans.push({...p,uid:id,name:uniqueName(dest.plans,p.name+' (recovered)')});
        if(current===p.uid)current=id;
      }else if(i<0)dest.plans.push({...p,name:uniqueName(dest.plans,p.name)});
      else dest.plans[i]=p;
    }
    if(t===next.team||!equal(book,before.teams[t]))dest.active=Math.max(0,dest.plans.findIndex(p=>p.uid===current));
  }
  for(const [id,v] of Object.entries(next.evaluations)){
    if(equal(before.evaluations[id],v))continue;
    if(!equal(before.evaluations[id],disk.evaluations[id])){
      if(!keepBoth)throw new StaleEdit();
      (out.recovered??=[]).push({id,evaluation:v});
    }else out.evaluations[id]=v;
  }
  if(!equal(before.moves,next.moves)){
    if(!equal(disk.moves,before.moves)){
      if(!keepBoth)throw new StaleEdit();
      (out.recovered??=[]).push({moves:next.moves});
    }else out.moves=next.moves;
  }
  return out;
}
export function uniqueName(list,name){
  const names=new Set(list.map(p=>p.name.toLowerCase()));
  let result=name;
  for(let i=2;names.has(result.toLowerCase());i++)result=name+' '+i;
  return result;
}
export function budget(p){
  const priced=p.staff.filter(x=>Number.isFinite(x.cost));
  const total=priced.reduce((sum,x)=>sum+x.cost,0);
  return {total,missing:p.staff.length-priced.length,balance:p.budget==null?null:p.budget-total};
}
export function reportsTo(p,x,unitOf){
  if(x.manager!==undefined)return x.manager;
  const role=x.jobs[0];
  const parent=({off:'OC',def:'DC',st:'STC'})[unitOf(role)];
  const lead=r=>p.staff.find(row=>row.jobs.includes(r)&&row.id!==x.id)?.id;
  if(x.jobs.includes('HC'))return '';
  return (parent&&!x.jobs.includes(parent)&&lead(parent))||lead('HC')||'';
}
export function cycleIn(staff){
  const managers=new Map(staff.map(x=>[x.id,x.manager]));
  for(const {id} of staff){
    let cursor=id;
    const seen=new Set();
    while(cursor){
      if(seen.has(cursor))return true;
      seen.add(cursor);cursor=managers.get(cursor);
    }
  }
  return false;
}
// Infer only documented development responsibilities. A title is not evidence
// of a particular playbook, play-calling authority, or coaching quality.
export function roomEvidence(c){
  if(c.unknown)return [];
  const rules=[[/\bquarterbacks?\b/i,'QB development'],[/\bdefensive line\b/i,'Defensive line development'],[/\b(secondary|defensive backs|cornerbacks|safeties)\b/i,'Secondary development']];
  const jobs=[c.t,...c.history.map(s=>s[3])].filter(Boolean);
  return rules.flatMap(([re,tag])=>{
    const source=jobs.find(t=>re.test(t));
    return source?[{tag,source}]:[];
  });
}
