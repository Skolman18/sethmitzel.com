// Planning assumptions only. Actual league windows and contract rights must be
// recorded for this cycle. No job title alone establishes a right to interview.
export const modes = {
  Realistic:'Stop restricted moves, unresolved lateral moves and major obstacles. Flag uncertain hires.',
  'Front Office':'Require documented clearance, interest, timing and interview checks before assignment.',
  Sandbox:'Allow any assignment. Recorded risks remain visible.'
};
export const statuses = {
  ready:'Available', permission:'Permission review', obstacle:'Major obstacle',
  blocked:'Restricted', unknown:'Unknown'
};
export const modeOf=p=>Object.hasOwn(modes,p.mode)?p.mode:'Realistic';
export const today=()=>new Date().toISOString().slice(0,10);
export const cycleOf=p=>p.cycle||Number((p.day||today()).slice(0,4));
export const reviewKey=(c,r,p)=>JSON.stringify([cycleOf(p),c.id,c.team,c.r,r]);
export const reviewOf=(c,r,p)=>p.reviews?.[reviewKey(c,r,p)]||{};

export function assess(c,r,team,p,review=reviewOf(c,r,p)){
  const mode=modeOf(p), day=p.day||today();
  const home=String(team).startsWith('CFB:')?String(team).slice(4):'NFL:'+team, external=c.team!==home;   // college builder passes 'CFB:<program>'
  const nfl=external&&c.src==='NFL', college=external&&c.src==='College';
  const open=review.contract==='clear', permission=['granted','exempt'].includes(review.permission);
  const denied=[], risks=[], permissions=[], unknown=[], checks=[];
  if(review.permission==='denied')denied.push('Permission denied');
  if(review.contract==='blocked')denied.push('Contract prevents the move');
  if(review.interest==='declined')denied.push('Candidate declined');
  if(review.start&&day<review.start)denied.push('Window opens '+review.start);
  if(review.end&&day>review.end)denied.push('Window closed '+review.end);
  if(review.start&&review.end&&review.end<review.start)denied.push('Invalid date range');
  if(review.interview&&review.interview>day)denied.push('Interview scheduled for '+review.interview);
  if(review.interviews==='pending')denied.push('Required interviews outstanding');
  if(review.contract==='buyout')risks.push('Release or buyout unresolved');
  if(review.interest==='unlikely')risks.push('Low interest');
  if(nfl&&c.r==='HC'&&!open)risks.push('Sitting head coach · confirm contractual release');
  if(college&&c.r==='HC'&&!open)risks.push('College head coach · check exit terms');
  if(!permission&&review.permission!=='denied'){
    if(review.permission==='pending')permissions.push('Permission requested');
    else if(nfl)permissions.push(c.r===r?'Lateral move · check permission':'Verify access for this NFL role');
    else unknown.push('Interview access unverified');
  }
  if(!open&&review.contract!=='blocked'&&review.contract!=='buyout'){
    unknown.push(c.src==='Former'?'Employment and contract unknown':college?'Check college exit terms':'Contract not reviewed');
  }
  if(!['interested','declined','unlikely'].includes(review.interest))unknown.push('Interest unconfirmed');
  if(!review.start&&!review.end&&!review.noWindow)checks.push('Verify the hiring window');
  if(!['complete','exempt','pending'].includes(review.interviews))checks.push('Check required interviews');
  if(!review.rules)checks.push('Review applicable league policies');
  if(!review.source?.trim())checks.push('Record a policy source');
  const status=denied.length?'blocked':risks.length?'obstacle':permissions.length?'permission':unknown.length||checks.length?'unknown':'ready';
  const pending=review.permission==='pending'||(nfl&&c.r===r&&!permission);
  const stop=mode==='Front Office'?status!=='ready':mode==='Realistic'&&(denied.length>0||risks.length>0||pending);
  const reasons=[...denied,...risks,...permissions,...unknown,...checks];
  return {status,stop,reasons,reason:reasons[0]||'Cleared in this scenario',mode};
}
