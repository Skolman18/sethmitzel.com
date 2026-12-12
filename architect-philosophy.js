// Scheme vocabulary is shared by scouting reports and scenario priorities.
export const groups={
  off:{
    'Passing system':['West Coast','Erhardt-Perkins','Spread','Air Raid','Vertical','Quick game'],
    'Run concepts':['Wide zone','Inside zone','Gap / power','Read option'],
    'Design & development':['Play action','Motion','RPO','Tempo','QB development','Passing game design','Shanahan / McVay concepts']
  },
  def:{
    'Front & run fits':['Multiple fronts','Even front','Odd front','4–3 base','3–4 base','Run defense','Defensive line development'],
    'Coverage':['Split safety','Single high','Man coverage','Zone coverage','Match coverage','Fangio concepts','Secondary development'],
    'Pressure plan':['Pressure','Simulated pressure','Four-man rush','Disguise']
  }
};
export const schemes=Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,Object.values(g).flat()]));
export const templates={
  off:{
    'Zone & play action':['Wide zone','West Coast','Play action','Motion'],
    'Power & vertical':['Gap / power','Vertical','Play action'],
    'Spread & tempo':['Spread','Inside zone','RPO','Tempo','Quick game'],
    'Develop a young QB':['QB development','Quick game','Motion','Play action']
  },
  def:{
    'Split safety & disguise':['Split safety','Match coverage','Multiple fronts','Simulated pressure','Disguise'],
    'Pressure & man':['Pressure','Man coverage','Single high','Multiple fronts'],
    'Four-man rush & zone':['Even front','Zone coverage','Four-man rush','Defensive line development']
  }
};
export function philosophyMatch(p,traits,side,role,caller){
  const sides=side==='top'?['off','def']:['off','def'].includes(side)?[side]:[];
  const desired=sides.flatMap(k=>p[k]);
  const matches=desired.filter(t=>traits.includes(t));
  const relevant=traits.filter(t=>sides.some(k=>schemes[k].includes(t)));
  const wantsCall=sides.filter(k=>role&&p.callPlan?.[k]===role);
  const proven=wantsCall.some(k=>caller==='Both'||caller===(k==='off'?'Offense':'Defense'));
  const points=Math.min(18,matches.length*6);
  const label=!sides.length?'No unit scheme for this role':!desired.length?'No scheme selected':
    !relevant.length?'Scheme unknown':matches.length?matches.length+' of '+desired.length+' priorities · '+matches.join(', '):'No recorded match';
  return {matches,points,callPoints:proven?6:0,label:label+(wantsCall.length?(proven?' · Play calling scouted':' · Verify play calling'):'')};
}

