"use strict";
/* ---------- data ---------- */
const REGIONS=["MW","NE","S","W","T"];
const REGNAME={MW:"Midwest",NE:"Northeast",S:"South",W:"West",T:"Territories"};
const DEFAULT_CANDS=[
 {id:"vance",name:"JD Vance",role:"Vice President",home:"OH",poll:39.1,mods:{MW:.10,NE:0,S:.05,W:0,T:0},on:true},
 {id:"rubio",name:"Marco Rubio",role:"Secretary of State",home:"FL",poll:18.2,mods:{MW:0,NE:.05,S:.05,W:0,T:.10},on:true},
 {id:"desantis",name:"Ron DeSantis",role:"Governor of Florida",home:"FL",poll:9.0,mods:{MW:.05,NE:0,S:.10,W:0,T:0},on:true},
 {id:"rfk",name:"Robert F. Kennedy Jr.",role:"HHS Secretary",home:"CA",poll:4.7,mods:{MW:0,NE:.10,S:-.10,W:.15,T:0},on:true},
 {id:"haley",name:"Nikki Haley",role:"Fmr. UN Ambassador",home:"SC",poll:3.8,mods:{MW:0,NE:.30,S:-.10,W:0,T:0},on:true},
 {id:"cruz",name:"Ted Cruz",role:"Senator, Texas",home:"TX",poll:3.5,mods:{MW:.05,NE:-.10,S:.10,W:.05,T:0},on:true},
 {id:"paul",name:"Rand Paul",role:"Senator, Kentucky",home:"KY",poll:3.0,mods:{MW:0,NE:.10,S:0,W:.10,T:0},on:true},
 {id:"jkennedy",name:"John Kennedy",role:"Senator, Louisiana",home:"LA",poll:3.0,mods:{MW:0,NE:-.05,S:.10,W:0,T:0},on:true},
 {id:"hegseth",name:"Pete Hegseth",role:"Secretary of Defense",home:"TN",poll:2.0,mods:{MW:.05,NE:-.05,S:.05,W:0,T:0},on:true},
 {id:"youngkin",name:"Glenn Youngkin",role:"Fmr. Governor of Virginia",home:"VA",poll:1.5,mods:{MW:0,NE:.10,S:.05,W:0,T:0},on:true},
 {id:"massie",name:"Thomas Massie",role:"Congressman, Kentucky",home:"KY",poll:1.5,mods:{MW:0,NE:.05,S:0,W:.05,T:0},on:true},
 {id:"burgum",name:"Doug Burgum",role:"Fmr. Governor of North Dakota",home:"ND",poll:1.0,mods:{MW:.10,NE:0,S:0,W:.05,T:0},on:true},
 {id:"christie",name:"Chris Christie",role:"Fmr. Governor of New Jersey",home:"NJ",poll:1.0,mods:{MW:0,NE:.25,S:-.10,W:0,T:0},on:true},
 {id:"kemp",name:"Brian Kemp",role:"Governor of Georgia",home:"GA",poll:1.0,mods:{MW:0,NE:.05,S:.10,W:0,T:0},on:true},
 {id:"mccormick",name:"Dave McCormick",role:"Senator, Pennsylvania",home:"PA",poll:0.5,mods:{MW:.05,NE:.10,S:-.05,W:0,T:0},on:true},
];
// date(m,d), name, code, region, delegates, rule, threshold
const C=[
 ["2028-01-17","Iowa","IA","MW",40,"P",0],["2028-01-25","New Hampshire","NH","NE",22,"P",.10],
 ["2028-02-08","Nevada","NV","W",26,"P",0],["2028-02-26","South Carolina","SC","S",50,"W",0],
 ["2028-02-29","Michigan","MI","MW",55,"H",.20],
 ["2028-03-04","Idaho","ID","W",32,"H",.20],["2028-03-04","Missouri","MO","MW",54,"H",.20],["2028-03-04","D.C.","DC","S",19,"H",.15],["2028-03-06","North Dakota","ND","MW",29,"P",0],
 ["2028-03-07","Alabama","AL","S",50,"H",.20],["2028-03-07","Alaska","AK","W",29,"P",.13],["2028-03-07","Arkansas","AR","S",40,"H",.15],["2028-03-07","California","CA","W",169,"H",.10],["2028-03-07","Colorado","CO","W",37,"H",.10],["2028-03-07","Maine","ME","NE",20,"H",.10],["2028-03-07","Massachusetts","MA","NE",40,"P",.20],["2028-03-07","Minnesota","MN","MW",39,"H",.20],["2028-03-07","North Carolina","NC","S",74,"P",0],["2028-03-07","Oklahoma","OK","S",43,"H",.15],["2028-03-07","Tennessee","TN","S",58,"H",.20],["2028-03-07","Texas","TX","S",161,"H",.20],["2028-03-07","Utah","UT","W",40,"H",.15],["2028-03-07","Vermont","VT","NE",17,"H",.20],["2028-03-07","Virginia","VA","S",48,"H",0],["2028-03-07","American Samoa","AS","T",9,"W",0],
 ["2028-03-11","Guam","GU","T",9,"W",0],["2028-03-14","Georgia","GA","S",59,"H",.20],["2028-03-14","Hawaii","HI","W",19,"H",0],["2028-03-14","Mississippi","MS","S",40,"H",.15],["2028-03-14","Washington","WA","W",43,"H",.20],
 ["2028-03-18","N. Mariana Is.","MP","T",9,"W",0],["2028-03-21","Arizona","AZ","W",43,"W",0],["2028-03-21","Florida","FL","S",125,"W",0],["2028-03-21","Illinois","IL","MW",64,"W",0],["2028-03-21","Kansas","KS","MW",39,"H",.20],["2028-03-21","Ohio","OH","MW",79,"W",0],
 ["2028-03-25","Louisiana","LA","S",47,"P",.20],["2028-04-04","Connecticut","CT","NE",28,"H",.20],["2028-04-04","Delaware","DE","S",16,"W",0],["2028-04-04","New York","NY","NE",91,"H",.20],["2028-04-04","Rhode Island","RI","NE",19,"P",.10],["2028-04-04","Wisconsin","WI","MW",41,"W",0],
 ["2028-04-22","Wyoming","WY","W",29,"P",0],["2028-04-23","Puerto Rico","PR","T",23,"H",.20],["2028-04-25","Pennsylvania","PA","NE",67,"P",0],
 ["2028-05-02","Indiana","IN","MW",58,"W",0],["2028-05-09","Maryland","MD","S",37,"W",0],["2028-05-09","Nebraska","NE","MW",36,"W",0],["2028-05-09","West Virginia","WV","S",32,"W",0],["2028-05-16","Kentucky","KY","S",46,"P",.05],["2028-05-16","Oregon","OR","W",31,"P",.03],
 ["2028-06-06","Montana","MT","W",31,"W",0],["2028-06-06","New Jersey","NJ","NE",12,"W",0],["2028-06-06","New Mexico","NM","W",22,"P",.15],["2028-06-06","South Dakota","SD","MW",31,"W",0],["2028-06-10","U.S. Virgin Is.","VI","T",4,"W",0]
].map(r=>({date:r[0],name:r[1],code:r[2],reg:r[3],del:r[4],rule:r[5],thr:r[6]}));
const TOTAL=C.reduce((a,c)=>a+c.del,0), NEEDED=Math.floor(TOTAL/2)+1;
const STATECODES=[...new Set(C.map(c=>c.code))].sort();
const CAUCUS=new Set(["IA","NV","ID","MO","ND","UT","HI","WY","AK","AS","GU","MP","VI"]);
const LANES=["MAGA","Conservative","Hawk","Establishment","Moderate","Libertarian","Populist"];
const LANE={vance:"MAGA",hegseth:"MAGA",desantis:"Conservative",cruz:"Conservative",jkennedy:"Conservative",rubio:"Hawk",youngkin:"Establishment",burgum:"Establishment",haley:"Moderate",christie:"Moderate",paul:"Libertarian",massie:"Libertarian",rfk:"Populist",kemp:"Establishment",mccormick:"Establishment"};
const ISSUES=[
 {k:"war",n:"Iran war",o:["Defend the war","Stay vague","Wind it down"],base:0,reg:{MW:-.1,NE:-.2,S:.2,W:-.1,T:0}},
 {k:"tariffs",n:"Tariffs",o:["Expand tariffs","Targeted tariffs","Roll them back"],base:.1,reg:{MW:.2,NE:-.2,S:0,W:-.1,T:0}},
 {k:"immig",n:"Immigration",o:["Mass deportations","Border security first","Legal immigration reform"],base:.4,reg:{MW:0,NE:-.3,S:.1,W:.1,T:-.2}},
 {k:"spend",n:"Spending & debt",o:["Deep spending cuts","Hold the line","Protect entitlements"],base:.15,reg:{MW:0,NE:.1,S:-.05,W:.1,T:-.2}},
 {k:"ukraine",n:"Ukraine aid",o:["Keep the aid flowing","Audit and limit","End the aid"],base:-.2,reg:{MW:0,NE:.3,S:-.1,W:-.1,T:0}},
 {k:"abortion",n:"Abortion",o:["National limit","Leave it to the states","Avoid the issue"],base:0,reg:{MW:0,NE:-.4,S:.3,W:-.1,T:.1}},
 {k:"tech",n:"Big Tech & AI",o:["Break up Big Tech","Light-touch rules","Let the market lead"],base:.1,reg:{MW:.05,NE:-.05,S:.05,W:-.1,T:0}},
];
const IK=ISSUES.map(i=>i.k), ISS=Object.fromEntries(ISSUES.map(i=>[i.k,i]));
// stance index per issue: 0 = first option, 1 = middle, 2 = third
const LANE_ST={
 MAGA:{war:2,tariffs:0,immig:0,spend:1,ukraine:2,abortion:1,tech:0},
 Conservative:{war:0,tariffs:1,immig:0,spend:0,ukraine:1,abortion:0,tech:1},
 Hawk:{war:0,tariffs:1,immig:1,spend:1,ukraine:0,abortion:1,tech:1},
 Establishment:{war:1,tariffs:2,immig:1,spend:1,ukraine:0,abortion:1,tech:1},
 Moderate:{war:0,tariffs:2,immig:2,spend:0,ukraine:0,abortion:2,tech:1},
 Libertarian:{war:2,tariffs:2,immig:1,spend:0,ukraine:2,abortion:1,tech:2},
 Populist:{war:2,tariffs:0,immig:1,spend:2,ukraine:2,abortion:2,tech:0},
};
const fitOf=(st,k,reg)=>(1-st[k])*(ISS[k].base+(reg?ISS[k].reg[reg]:0));
const ROUNDS=[
 {label:"Spring 2027",pre:true,ev:"explore"},
 {label:"Summer 2027",pre:true,ev:"announce"},
 {label:"August 2027",pre:true,ev:"debate1",debate:"Milwaukee debate"},
 {label:"Fall 2027",pre:true,ev:"signature"},
 {label:"November 2027",pre:true,ev:"maralago",trump:true},
 {label:"December 2027",pre:true,ev:"debatedm",debate:"Des Moines debate"},
 {label:"Late December",pre:true,ev:"money"},
 {label:"Iowa Caucuses",codes:["IA"],ev:"iowa"},
 {label:"New Hampshire Primary",codes:["NH"],ev:"nh",debate:"Manchester debate"},
 {label:"Nevada",codes:["NV"],ev:"nevada"},
 {label:"South Carolina",codes:["SC"],ev:"sc",debate:"Charleston debate",trump:true},
 {label:"Michigan",codes:["MI"]},
 {label:"Early March",codes:["ID","MO","DC","ND"],ev:"debatehou",debate:"Houston debate"},
 {label:"Super Tuesday",codes:["AL","AK","AR","CA","CO","ME","MA","MN","NC","OK","TN","TX","UT","VT","VA","AS"],ev:"supertues",trump:true},
 {label:"Mid-March",codes:["GU","GA","HI","MS","WA"]},
 {label:"Big Ten Tuesday",codes:["MP","AZ","FL","IL","KS","OH"]},
 {label:"Northeast & Wisconsin",codes:["LA","CT","DE","NY","RI","WI"],trump:true},
 {label:"Late April",codes:["WY","PR","PA"]},
 {label:"May Primaries",codes:["IN","MD","NE","WV","KY","OR"],trump:true},
 {label:"Final Primaries",codes:["MT","NJ","NM","SD","VI"]},
];
/* ---------- events ----------
 fx keys: n=[mean,sd] national pts · r rival pts · l this round's states · loc {CODE:[m,sd]} · home · reg {region:delta}
 c cash · cs [m,sd] cash · t Trump relationship · org / enth / don / heat / burn (number or [m,sd]) · pull drop odds · weakhit · conv · lead */
const EV={
explore:{t:"Testing the waters",s:"It's spring 2027. Nobody has declared yet, but donors and operatives are picking sides. How do you start?",o:[
 {a:"Quiet exploratory committee",h:"Builds money and staff without headlines.",fx:{c:5,org:6,don:4},g:"Donors like the discipline.",b:"Reporters notice and say you're dithering."},
 {a:"Book tour across early states",h:"Visibility plus book money.",fx:{cs:[5,3],enth:[6,4],n:[.5,1.5]},g:"Lines around the block at signings.",b:"Reviews are brutal and sales are thin."},
 {a:"Hire a top-tier team now",h:"Costly, but it builds your organization.",cost:4,fx:{org:15,burn:.8,don:3},g:"You poach the best operatives in the party.",b:"Two hires have messy pasts."},
 {a:"Leak that you're 'seriously considering'",h:"Buzz, some risk.",fx:{n:[1,2.5],enth:[3,4]},g:"The leak dominates a news cycle.",b:"The leak looks like an ego trip."},
 {a:"Stay quiet and keep your day job",h:"No risk, no gain.",fx:{n:[0,.5],don:-3},g:"You keep your powder dry.",b:"Donors drift to rivals who are moving."}]},
announce:{t:"Launch day",s:"Your team has the logos printed and the donors on hold. Where and how do you announce your campaign?",o:[
 {a:"Hometown rally",h:"Safe. Locks in your home state.",fx:{n:[1.2,.8],home:[5,1],enth:5},g:"A sea of signs back home.",b:"The rally is fine, but the coverage is thin."},
 {a:"Iowa barn launch",h:"Plant a flag in the first state.",fx:{n:[.5,.8],loc:{IA:[5,1.5]},org:4},g:"Iowa activists love the early attention.",b:"The barn was cold and the crowd was small."},
 {a:"Podcast blitz",h:"Huge reach, unpredictable.",fx:{n:[2,3],enth:[5,5]},g:"Clips rack up millions of views.",b:"One rambling answer becomes the story."},
 {a:"Policy speech, no frills",h:"Serious tone, steady donors.",fx:{n:[.8,.6],c:4,don:6},g:"Editorial boards call it substantive.",b:"Cable news cuts away after ten minutes."},
 {a:"Launch late, raise money first",h:"More cash, less buzz.",fx:{n:[-.5,.6],c:12,don:4,enth:-4},g:"You start the race with a war chest.",b:"Critics say you look hesitant."}]},
debate1:{t:"The first debate",s:"Milwaukee. Ten podiums, two hours, and a moderator eager for a clash. {rival} is center stage.",o:[
 {a:"Go after {rival} hard",h:"Big swing, big risk.",fx:{n:[1,3.5],r:[-2,1.5]},g:"Your line about {rival} is the clip of the night.",b:"The attack lands flat and the audience groans."},
 {a:"Stay above the fray",h:"Look presidential.",fx:{n:[.5,1],don:3},g:"You look calm and in command.",b:"Pundits say you disappeared."},
 {a:"Policy deep dive",h:"Wins over serious voters.",fx:{n:[.8,1.5],reg:{NE:.03},don:4},g:"Fact-checkers give you their best marks.",b:"Wonky answers bore the room."},
 {a:"Swing for a viral moment",h:"Could make or break you.",fx:{n:[1.5,4],enth:[5,5]},g:"Your one-liner trends for two days.",b:"The zinger misfires and becomes a meme."},
 {a:"Skip it and counterprogram",h:"Works best for a front-runner.",fx:{n:[-.8,2.5],lead:1.6},g:"Your rally draws more viewers than the debate.",b:"Rivals mock your empty podium all night."}]},
signature:{gen:()=>({t:"Pick your signature issue",s:"Your strategists want one issue at the center of everything you say. The campaign will hammer it at every stop. If voters agree with you on it, that's a big help. If they don't, it hurts.",o:["immig","tariffs","war","spend","tech"].map(k=>{const st=P().st,f=fitOf(st,k);return {a:`${ISS[k].n}: ${ISS[k].o[st[k]]}`,h:`Fit with GOP voters nationally: ${f>.12?"strong":f>.02?"decent":f>-.02?"neutral":"poor"}.`,fx:{sig:k,sal:{[k]:.4},n:[f*3,1]},g:"The message is crisp and voters know what you stand for.",b:"Pundits say the issue isn't landing."}})})},
maralago:{t:"Dinner at Mar-a-Lago",s:"President Trump hosts you for dinner. Publicly, he keeps saying he'll let the voters decide. His endorsement is the hardest prize in politics.",o:[
 {a:"Praise him and ask nothing",h:"Builds goodwill slowly.",fx:{t:.15,n:[.5,1],reg:{NE:-.02}},g:"He tells the press you're 'a very talented person.'",b:"He says nice things about everyone at the table."},
 {a:"Ask for the endorsement outright",h:"Direct. He might bristle.",fx:{n:[0,1.5],t:[0,.25]},g:"He smiles and says 'we'll see what the voters do.'",b:"He tells reporters he doesn't like being pushed."},
 {a:"Pitch your plan for his legacy",h:"Appeal to how he'll be remembered.",fx:{t:[.1,.12],n:[.3,1]},g:"He likes how you talk about his record.",b:"He changes the subject to golf."},
 {a:"Break with him on one issue",h:"Independents up, base risk.",fx:{n:[.5,3.5],t:-.3,reg:{NE:.10,S:-.05},enth:[2,5]},g:"Independent-heavy states take notice.",b:"MAGA influencers turn on you."},
 {a:"Skip it to fundraise",h:"Money now, frost later.",fx:{n:[-.5,1.5],t:-.15,c:6},g:"Donors appreciate the hustle.",b:"The snub is the story for a week."}]},
debatedm:{t:"Des Moines debate",s:"The last debate before Iowa votes. The field is smaller and the stakes are higher. Iowa voters are watching closely.",o:[
 {a:"Talk straight to Iowa farmers",h:"Local lift.",fx:{loc:{IA:[4,2]},n:[.3,1]},g:"Your answer on ethanol and tariffs wins the room.",b:"An answer on farm subsidies falls flat."},
 {a:"Challenge {rival} to a one-on-one",h:"Bold. Puts you in the top tier.",fx:{n:[1,3],r:[-.5,1.5]},g:"Pundits say it's a two-person race now.",b:"{rival} laughs it off."},
 {a:"Faith and family closing",h:"Evangelical Iowa.",fx:{loc:{IA:[3,2.5]},reg:{S:.02}},g:"Pastors call afterward to offer support.",b:"It sounds rehearsed."},
 {a:"Go after the absent front-runner",h:"Only works if someone skipped.",fx:{n:[.6,2.5],r:[-1,1.2]},g:"The empty podium becomes your prop.",b:"Viewers find it petty."},
 {a:"Steady, mistake-free night",h:"Low risk.",fx:{n:[.3,.6],don:3},g:"Donors relax.",b:"No one remembers what you said."}]},
money:{t:"End-of-year money push",s:"The last fundraising deadline before voting starts. Where does your time go?",o:[
 {a:"Big-donor dinners",h:"Reliable cash.",fx:{c:15,n:[-.3,.8],don:5},g:"Checks roll in from the usual circles.",b:"A leaked donor list draws bad press."},
 {a:"Small-dollar online push",h:"Grassroots energy, variable haul.",fx:{cs:[9,6],n:[.5,1],enth:4},g:"A record online day.",b:"Email fatigue. The haul disappoints."},
 {a:"Bless a super PAC",h:"Outside money, less control.",fx:{c:10,n:[0,1.5],heat:[1,1.5]},g:"The PAC runs sharp ads for you.",b:"The PAC runs an ad you have to disavow."},
 {a:"Staff up Iowa and New Hampshire",h:"Costs money, builds ground game.",cost:8,fx:{loc:{IA:[3,1],NH:[3,1]},org:12,burn:.6},g:"Organizers knock thousands of doors.",b:"Turnover slows the build-out."},
 {a:"Write yourself a check",h:"Fast money, bad optics.",fx:{c:10,n:[-.8,1],don:-5},g:"You're fully funded through Super Tuesday.",b:"'Buying the nomination' headlines follow."}]},
iowa:{t:"Final week in Iowa",s:"Caucus night is days away and the snow is falling. Caucuses reward organization and enthusiasm. How do you close?",o:[
 {a:"Hit all 99 counties",h:"Retail politics, cheap.",cost:3,fx:{l:[5,2],org:4},g:"Pizza Ranch crowds overflow.",b:"Blizzards cancel half the stops."},
 {a:"Buy the Des Moines airwaves",h:"Expensive, dependable.",cost:10,fx:{l:[4,1.5]},g:"You own every ad break.",b:"Voters tune out the ad clutter."},
 {a:"Pastors and church outreach",h:"Evangelicals decide Iowa.",fx:{l:[3.5,2.5],reg:{S:.02},enth:4},g:"Pastors line up behind you.",b:"A key pastor endorses a rival instead."},
 {a:"Skip Iowa, bet on New Hampshire",h:"Lose here, gain next week.",fx:{l:[-6,1],loc:{NH:[5,1.5]},enth:-3},g:"New Hampshire likes being taken seriously.",b:"Skipping Iowa is called a sign of weakness."},
 {a:"Bus in volunteers from out of state",h:"Organization surge.",cost:5,fx:{l:[3,1.5],org:8},g:"Your door-knock numbers double.",b:"Locals resent the out-of-staters."}]},
nh:{t:"Granite State town halls",s:"New Hampshire voters like to ask questions in person, and independents can vote. How do you play it?",o:[
 {a:"Marathon town halls",h:"Grind it out.",fx:{l:[4,2]},g:"You answer every question for 3 hours.",b:"A testy exchange with a voter goes viral."},
 {a:"Court independents",h:"Big upside here, costs in the South.",fx:{l:[5,3],reg:{S:-.03}},g:"Independents break your way.",b:"Independents stay home."},
 {a:"Woo the local paper's editorial board",h:"An endorsement could swing it.",fx:{l:[3,3]},g:"The state's biggest paper endorses you.",b:"The paper endorses {rival}."},
 {a:"Negative mailers on {rival}",h:"Dents a rival.",cost:4,fx:{r:[-1.5,1],n:[-.3,1]},g:"{rival}'s numbers dip.",b:"Voters punish the negativity."},
 {a:"Head south early",h:"Concede here, build in South Carolina.",fx:{l:[-4,1],loc:{SC:[4,1.5]}},g:"South Carolina crowds are huge.",b:"Your NH team is demoralized."}]},
nevada:{t:"Western swing",s:"Nevada's caucus rewards organization. What's your play out West?",o:[
 {a:"Rural ranch tour",h:"Rural voters, regional lift.",fx:{l:[3,2],reg:{W:.04}},g:"Ranchers love the boots-on-the-ground tour.",b:"Long drives, small crowds."},
 {a:"Hispanic outreach in Las Vegas",h:"Growing GOP bloc.",fx:{l:[3,3],reg:{T:.05}},g:"Turnout in Clark County surprises everyone.",b:"The event draws protesters and bad press."},
 {a:"Spanish-language ad buy",h:"Costs money, steady gain.",cost:5,fx:{l:[4,1.5]},g:"The ads are everywhere on Univision.",b:"A clunky translation gets mocked."},
 {a:"Casino-floor caucus sites",h:"Organization play.",cost:3,fx:{l:[3,1.5],org:5},g:"Your precinct captains are everywhere.",b:"Half your captains no-show."},
 {a:"Skip ahead to South Carolina",h:"Bank on the South.",fx:{l:[-4,1],loc:{SC:[4,1]}},g:"Lowcountry rallies are packed.",b:"Nevada organizers quit in frustration."}]},
sc:{t:"The Southern firewall",s:"South Carolina is winner-take-all, and it often picks the nominee. How do you fight for it?",o:[
 {a:"Military and veterans focus",h:"Big bases, patriotic voters.",fx:{l:[4,2],reg:{S:.03}},g:"Veterans line up to shake your hand.",b:"A veterans group criticizes your record."},
 {a:"Evangelical leaders summit",h:"Upstate churches matter.",fx:{l:[4,2.5],enth:3},g:"Bob Jones country is on board.",b:"Leaders stay neutral."},
 {a:"Massive TV buy",h:"Expensive, reliable.",cost:12,fx:{l:[5,1.5]},g:"You dominate the airwaves.",b:"Saturation ads start to annoy voters."},
 {a:"Attack ads on {rival}",h:"Hurts them, maybe you too.",cost:6,fx:{r:[-2.5,1.5],n:[-.5,1.5],heat:1},g:"{rival} spends the week on defense.",b:"The ad is called a low blow."},
 {a:"Land a home-state endorsement",h:"A big local name.",fx:{l:[3,3],n:[.5,1]},g:"A popular local leader endorses you.",b:"The endorsement goes to {rival}."}]},
debatehou:{t:"Houston debate",s:"Super Tuesday is days away, and Texas and California are the prizes. The last big debate of the primary.",o:[
 {a:"Own the border question",h:"Texas audience.",fx:{loc:{TX:[4,2]},n:[.4,1.5]},g:"The Houston crowd is on its feet.",b:"Your plan gets picked apart."},
 {a:"Make it a two-person race",h:"Ignore everyone but {rival}.",fx:{n:[.8,2.5],r:[-1,1.5]},g:"The night becomes you vs. {rival}.",b:"The rest of the field gangs up on you."},
 {a:"Energy and jobs pitch",h:"Oil patch and Mountain West.",fx:{loc:{TX:[2,1.5],OK:[3,1.5],CO:[2,1.5],UT:[2,1.5]}},g:"The energy lobby cheers.",b:"It sounds like a commercial."},
 {a:"California outreach answer",h:"169 delegates.",fx:{loc:{CA:[4,2.5]},reg:{S:-.02}},g:"Your answer plays well on the coast.",b:"It plays badly with Texans in the room."},
 {a:"Big unity moment",h:"Look like the nominee.",fx:{n:[.6,1.5],don:5},g:"You look like the presumptive nominee.",b:"Called premature."}]},
supertues:{t:"Super Tuesday",s:"Sixteen contests on one day, with California and Texas the biggest prizes. You can't be everywhere. Where do you put your money?",o:[
 {a:"Texas and the South",h:"Biggest delegate haul by region.",cost:10,fx:{loc:{TX:[5,2],AL:[4,2],AR:[4,2],OK:[4,2],TN:[4,2],NC:[4,2],VA:[4,2]}},g:"Southern TV markets are yours.",b:"Southern voters had already decided."},
 {a:"California mega-buy",h:"169 delegates in one state.",cost:14,fx:{loc:{CA:[7,2]}},g:"You're on every screen from San Diego to Redding.",b:"California ad rates eat your budget."},
 {a:"Midwest and Mountain West",h:"Cheaper markets.",cost:6,fx:{loc:{MN:[5,2],CO:[5,2],UT:[5,2],AK:[4,2]}},g:"Overlooked states reward the attention.",b:"Low turnout dulls the effect."},
 {a:"Spread thin everywhere",h:"A little bit everywhere.",cost:8,fx:{l:[2.5,1]},g:"You show up everywhere.",b:"Nobody feels you showed up."},
 {a:"National TV push",h:"Free media, high variance.",fx:{n:[1.5,2.5]},g:"Your Sunday interview dominates the week.",b:"A rough interview hurts you nationally."}]},
convention:{t:"Contested convention",s:"No one reached {needed} delegates. The fight moves to the convention floor, where delegates can switch after the first ballot.",o:[
 {a:"Offer the VP slot to third place",h:"Their delegates for the ticket.",fx:{conv:.12},g:"Third place shakes your hand on stage.",b:"Third place says no deal."},
 {a:"Fight the rules committee",h:"Rules decide who wins.",fx:{conv:[.06,.15]},g:"The rules break your way.",b:"The rules committee sides with your rival."},
 {a:"Unity speech to the delegates",h:"Win the room.",fx:{conv:[.05,.08]},g:"Delegates give you a standing ovation.",b:"Polite applause, no movement."},
 {a:"Woo delegates one by one",h:"Slow, steady.",fx:{conv:.07},g:"Your whip count keeps rising.",b:"Rival whips match you vote for vote."},
 {a:"Promise to back the winner either way",h:"Graceful. Lowers your odds.",fx:{conv:-.05},g:"Delegates respect your loyalty.",b:"Delegates take you at your word."}]},
};
const DECK={
oppo:{t:"Opposition research drop",s:"A national outlet runs a story on your past business dealings. It's murky but damaging.",o:[
 {a:"Deny and attack the media",h:"Base loves it. Risky.",fx:{n:[.5,3],enth:4,heat:[1,2]},g:"Supporters rally to you.",b:"The story grows legs."},
 {a:"Release everything",h:"Short pain, long gain.",fx:{n:[.1,.8],heat:-1},g:"The story dies in two days.",b:"The documents raise new questions."},
 {a:"Ignore it",h:"Hope it fades.",fx:{n:[-1,2],heat:2},g:"It fades fast.",b:"The silence looks like guilt."},
 {a:"Blame {rival}'s campaign",h:"Muddy the waters.",fx:{n:[0,2.5],r:[-1,1.5]},g:"Reporters start digging into {rival}.",b:"No proof, and it backfires."},
 {a:"Joke about it on late-night TV",h:"Disarming, if it lands.",fx:{n:[.8,2],heat:-.5},g:"The bit is a hit.",b:"The joke falls flat."}]},
iran:{t:"The war question",s:"At a forum, a moderator asks if the Iran war was the right call. It's dividing the party after the midterm losses.",o:[
 {a:"Defend it fully",h:"Pleases hawks and loyalists.",fx:{n:[.5,2.5],t:.08,reg:{NE:-.03}},g:"Hawks and loyalists cheer.",b:"Swing-state Republicans wince."},
 {a:"Call it a mistake",h:"Big variance.",fx:{n:[.5,3.5],t:-.15,reg:{NE:.05,S:-.03}},g:"War-weary voters flock to you.",b:"You're branded disloyal."},
 {a:"Pivot to troops and veterans",h:"Safe ground.",fx:{n:[.6,1.2]},g:"A strong answer on honoring service.",b:"Called an obvious dodge."},
 {a:"Pivot to the economy",h:"Change the subject.",fx:{n:[.4,1]},g:"Voters care more about prices anyway.",b:"The moderator presses you, and you look evasive."},
 {a:"Call for a full review",h:"Measured, may read as weak.",fx:{n:[0,2]},g:"You sound thoughtful.",b:"Nobody likes a fence-sitter."}]},
jobs:{t:"A bad jobs report",s:"Unemployment ticks up and prices are still high. Voters want answers.",o:[
 {a:"Blame the new Congress",h:"Democrats now hold both chambers.",fx:{n:[.6,1.5]},g:"The message lands with the base.",b:"It reads as finger-pointing."},
 {a:"Roll out a tax-cut plan",h:"Bold policy.",fx:{n:[1,2],don:5},g:"Economists debate it for a week, and that's good for you.",b:"The plan's math gets shredded."},
 {a:"Promise tariff relief",h:"Popular with some, divisive.",fx:{n:[.5,2.5]},g:"Farm-state voters take note.",b:"Allies of the administration are irritated."},
 {a:"Stay on message",h:"Discipline.",fx:{n:[.2,.7]},g:"Steady wins the week.",b:"You miss the moment."},
 {a:"Attack the Fed",h:"Fiery, unpredictable.",fx:{n:[.5,3],don:-4,enth:4},g:"The crowd roars.",b:"Markets dip and you take the blame."}]},
gaffe:{t:"Hot mic",s:"A hot mic catches you mocking voters in an upcoming state. The clip is everywhere.",o:[
 {a:"Apologize fast",h:"Limit the damage.",fx:{n:[-.3,.8],l:[-1,1],heat:1},g:"The apology is accepted.",b:"The apology itself gets mocked."},
 {a:"Double down",h:"Own it.",fx:{n:[0,3.5],enth:5,heat:[2,2]},g:"The base loves the defiance.",b:"It becomes a week-long firestorm."},
 {a:"Turn it into merch",h:"Fundraising gold, if it works.",fx:{n:[.3,2.5],cs:[5,3],heat:1},g:"T-shirts sell out.",b:"Seen as cynical."},
 {a:"Bury it with big news",h:"Costs money.",cost:4,fx:{n:[.3,1.5],heat:.5},g:"Your new ad takes over the cycle.",b:"Nobody buys the distraction."},
 {a:"Say nothing",h:"Ride it out.",fx:{n:[-1,1.5],heat:2.5},g:"Gone in 48 hours.",b:"Late-night hosts feast on it."}]},
attackad:{t:"Under fire",s:"{rival} launches a seven-figure attack ad on your record.",o:[
 {a:"Hit back in kind",h:"Expensive tit-for-tat.",cost:5,fx:{r:[-1.5,1.5],n:[-.3,1.5]},g:"Your response ad is sharper.",b:"Voters tune out both of you."},
 {a:"Ignore it",h:"Don't amplify.",fx:{n:[-.8,1]},g:"The ad doesn't stick.",b:"The charge goes unanswered."},
 {a:"Fact-check press conference",h:"Earned media.",fx:{n:[.3,1.5]},g:"Fact-checkers side with you.",b:"The presser draws more attention to the ad."},
 {a:"Answer with a funny ad",h:"Cheap and clever, if it lands.",cost:3,fx:{n:[.8,2]},g:"Your parody ad goes viral.",b:"The humor misses."},
 {a:"Fundraise off it",h:"Turn the attack into cash.",fx:{cs:[7,3],n:[0,1],enth:3},g:"Supporters rush to donate.",b:"Small haul, and the attack lingers."}]},
gov:{t:"A governor's endorsement",s:"A popular governor in an upcoming state is undecided and taking calls.",o:[
 {a:"Promise a cabinet post",h:"Effective, a bit transactional.",fx:{l:[4,2],n:[-.2,1],heat:.5},g:"The governor endorses you on the capitol steps.",b:"The deal leaks and looks sleazy."},
 {a:"Personal ask over dinner",h:"Old-fashioned.",fx:{l:[3,2.5]},g:"The governor is all in.",b:"The governor stays neutral."},
 {a:"Court their donors instead",h:"Money over endorsement.",fx:{c:8,don:4},g:"The governor's donor network opens up.",b:"Donors wait for the governor's lead."},
 {a:"Lobby them publicly on TV",h:"Pressure play.",fx:{l:[2,3],n:[.3,1.5]},g:"The pressure works.",b:"The governor resents being pressured."},
 {a:"Ask for their field team",h:"Organization over headlines.",fx:{org:[8,5],l:[1,1]},g:"Their county chairs join your campaign.",b:"Their team stays home."}]},
interview:{t:"The big interview",s:"Four networks and a mega-podcast all want you this week. You have time for one.",o:[
 {a:"Fox News prime time",h:"Home turf.",fx:{n:[1,1.5],reg:{S:.02}},g:"A friendly, strong hour.",b:"The host asks a tougher question than expected."},
 {a:"Three-hour podcast",h:"Huge young audience, long rope.",fx:{n:[1,3],enth:[4,4]},g:"You come off as authentic.",b:"Hour two goes off the rails."},
 {a:"Sunday show grilling",h:"Look tough under fire.",fx:{n:[.5,2],reg:{NE:.03},don:3},g:"You hold your own under fire.",b:"You get boxed in on a past vote."},
 {a:"Local TV in the next states",h:"Targeted.",fx:{l:[3,1.5]},g:"Local anchors love the access.",b:"Low ratings week."},
 {a:"Decline, stay on the trail",h:"Ground game.",fx:{l:[1.5,1],org:3},g:"Voters see you in person.",b:"Rivals own the news cycle."}]},
slump:{t:"Campaign in a slump",s:"Internal polls show your support softening. Staff are nervous and reporters smell blood.",o:[
 {a:"Fire the campaign manager",h:"Shake-up headlines.",cost:2,fx:{n:[.5,2.5],org:-5},g:"A new team brings new energy.",b:"Palace-intrigue stories dominate."},
 {a:"Big reset speech",h:"A fresh pitch.",fx:{n:[.8,2],enth:3},g:"The reset is well received.",b:"Same message, new podium."},
 {a:"Go negative across the board",h:"Drag everyone down.",fx:{r:[-1.5,1],n:[-.2,2],heat:1},g:"The field gets muddied.",b:"You look desperate."},
 {a:"Stay the course",h:"Trust the plan.",fx:{n:[0,1]},g:"Polls stabilize.",b:"The slide continues."},
 {a:"Hire a star strategist",h:"Costly, proven.",cost:6,fx:{n:[1,1.2],burn:.3},g:"The new strategist sharpens everything.",b:"Expensive, with little change."}]},
debate2:{t:"Debate night",s:"The field is smaller now. It's you, {rival}, and fewer podiums.",debate:"Primetime debate",o:[
 {a:"Go straight at {rival}",h:"Head-to-head.",fx:{n:[1,3],r:[-1.5,1.5]},g:"You win the exchanges.",b:"{rival} has the better comeback."},
 {a:"Speak to the camera",h:"Talk past the room.",fx:{n:[.8,1.5]},g:"Voters at home connect.",b:"You look scripted."},
 {a:"Lead on policy",h:"Steady and substantive.",fx:{n:[.6,1.2],don:3},g:"You're the most prepared on stage.",b:"Wonky and flat."},
 {a:"Show some humor",h:"Likability play.",fx:{n:[.9,2.2],enth:3},g:"The best laugh line of the cycle.",b:"The joke lands badly."},
 {a:"Play it safe",h:"Avoid a mistake.",fx:{n:[.2,.6]},g:"No mistakes.",b:"Forgettable."}]},
border:{t:"Border forum",s:"A border-state forum asks for your plan on immigration.",o:[
 {a:"Mass deportation plan",h:"Fires up the base.",fx:{n:[.7,2],reg:{NE:-.03,S:.03},enth:4},g:"Crowds roar.",b:"Some moderates are uneasy."},
 {a:"Border security tech focus",h:"Practical pitch.",fx:{n:[.5,1.2]},g:"Seen as serious and workable.",b:"Not red-meat enough."},
 {a:"Legal immigration reform",h:"Broad appeal, base risk.",fx:{n:[0,2.5],reg:{NE:.04,W:.02},don:4},g:"Business groups applaud.",b:"Activists call it amnesty."},
 {a:"Tour the border",h:"Visual, a little costly.",cost:3,fx:{l:[2,1.5],n:[.5,1.2]},g:"Powerful images from the wall.",b:"Overshadowed by other news."},
 {a:"Keep it short and pivot",h:"Low risk.",fx:{n:[.2,.8]},g:"Clean answer.",b:"Seen as dodging."}]},
veep:{t:"Running mate chatter",s:"Reporters keep asking who's on your shortlist.",o:[
 {a:"Hint at a governor from an upcoming state",h:"Local lift.",fx:{l:[3,2]},g:"Local voters love the hint.",b:"The governor shoots it down."},
 {a:"Float {rival} as a unity pick",h:"Bold. Could soften them.",fx:{n:[.5,2],r:[-1,1.5]},g:"{rival}'s voters warm to you.",b:"{rival} scoffs publicly."},
 {a:"Leak a shortlist",h:"Buzz machine.",fx:{n:[.5,2]},g:"The shortlist buzz helps you.",b:"Snubbed names grumble."},
 {a:"Refuse to discuss it",h:"Disciplined.",fx:{n:[.2,.5]},g:"Focus stays on you.",b:"Seen as presumptuous anyway."},
 {a:"Make a joke of it",h:"Light touch.",fx:{n:[.3,1.5]},g:"Charming moment.",b:"The joke offends someone."}]},
cash:{t:"Fundraising deadline",s:"The quarter closes at midnight and your spending is running high.",o:[
 {a:"Email and text blitz",h:"Grassroots cash.",fx:{cs:[8,4],enth:-2},g:"Small donors flood in.",b:"Unsubscribes spike."},
 {a:"Big-donor swing",h:"Fast money.",fx:{c:12,n:[-.3,.7],don:4},g:"Wall Street opens its wallet.",b:"'Bought and paid for' attacks follow."},
 {a:"Merch drop",h:"Money plus visibility.",fx:{cs:[5,3],n:[.3,.8],enth:3},g:"The hats sell out.",b:"A shipping snafu is mocked."},
 {a:"Pause fundraising, campaign instead",h:"Voters over donors.",fx:{l:[3,1],don:-3},g:"Voters notice the effort.",b:"Money gets tight."},
 {a:"Loan your campaign money",h:"Self-fund.",fx:{c:10,n:[-.5,.7],don:-3},g:"You can afford what you need.",b:"Looks like trouble."}]},
deal:{t:"A rival is wavering",s:"{weak} is low on money and taking calls about getting out.",o:[
 {a:"Offer a cabinet post for an endorsement",h:"Good odds.",fx:{pull:.5},g:"{weak} drops out and endorses you!",b:"{weak} says no and stays in."},
 {a:"Ask publicly for their support",h:"Long shot, free.",fx:{pull:.2,n:[.2,.5]},g:"{weak} drops out and backs you.",b:"{weak} declines politely."},
 {a:"Pay off their campaign debt",h:"Expensive, effective.",cost:6,fx:{pull:.65},g:"{weak} drops out and endorses you.",b:"{weak} takes the meeting but stays in."},
 {a:"Squeeze them out with attacks",h:"They may drop, but who do they back?",fx:{weakhit:3,pull:.12},g:"{weak} folds, and endorses you.",b:"{weak} hangs on and is now bitter."},
 {a:"Encourage them to stay in",h:"They split {rival}'s votes.",fx:{r:[-1,1]},g:"{weak} keeps eating into {rival}'s support.",b:"No real effect."}]},
rally:{t:"Massive rally offer",s:"An arena in an upcoming state can hold 20,000. Do you fill it?",o:[
 {a:"Book the arena",h:"Costly. Turnout could be huge or embarrassing.",cost:4,fx:{l:[3,2.5],n:[.5,1.5],enth:[5,4]},g:"A packed house and great TV.",b:"Empty upper decks on camera."},
 {a:"Smaller diner stops instead",h:"Retail politics.",fx:{l:[2.5,1]},g:"Voters love the personal touch.",b:"No national coverage."},
 {a:"Joint rally with surrogates",h:"Share the stage.",fx:{l:[2,2],n:[.3,1]},g:"The surrogates bring energy.",b:"A surrogate goes off script."},
 {a:"Tele-rally plus TV ads",h:"Money over crowds.",cost:6,fx:{l:[3.5,1.2]},g:"The ads reach every home.",b:"It feels impersonal."},
 {a:"Rest and debate prep",h:"Take a breather.",fx:{n:[.3,1]},g:"You come back sharper.",b:"Rivals outwork you."}]},
trump:{t:"Trump weighs in",s:"At a rally, President Trump says he likes 'a lot of them' and the voters will decide. Reporters want your response.",o:[
 {a:"Praise him effusively",h:"A little goodwill.",fx:{t:.1,n:[.5,1],reg:{NE:-.02}},g:"He calls you 'a winner' on social media.",b:"Called a suck-up."},
 {a:"Agree the voters should decide",h:"Balanced.",fx:{t:.05,n:[.3,.8]},g:"Smooth handling.",b:"Nothing changes."},
 {a:"Ask him to endorse you anyway",h:"Direct ask. He may bristle.",fx:{t:[-.05,.2],n:[0,1.5]},g:"He hints you're 'doing very well.'",b:"He tells you to earn it."},
 {a:"Say you'd govern differently",h:"Independence play.",fx:{t:-.15,n:[.4,2.5],reg:{NE:.04}},g:"Independents cheer.",b:"The base bristles."},
 {a:"No comment",h:"Safe.",fx:{n:[0,.6]},g:"No harm done.",b:"Looks evasive."}]},
pivot:{gen:()=>{const st=P().st;const r=IK.map(k=>[k,fitOf(st,k)]).sort((a,b)=>a[1]-b[1]);const w1=r[0][0],w2=r[1][0],best=r[r.length-1][0];
 return {t:"Your pollster's warning",s:`Your pollster says you're out of step with Republican voters on ${ISS[w1].n.toLowerCase()} and ${ISS[w2].n.toLowerCase()}. What do you do?`,o:[
 {a:`Shift on ${ISS[w1].n}`,h:"Move toward the base. Risk being called a flip-flopper.",fx:{flip:w1,n:[.3,1.5],heat:1,enth:-2},g:"The shift goes over smoothly.",b:"'Flip-flop' ads start running within hours."},
 {a:`Shift on ${ISS[w2].n}`,h:"Move toward the base. Risk being called a flip-flopper.",fx:{flip:w2,n:[.3,1.5],heat:1,enth:-2},g:"Voters welcome the change.",b:"Rivals compile your old quotes."},
 {a:`Double down on ${ISS[w1].n}`,h:"Conviction plays well with your base.",fx:{enth:6,don:-3,n:[0,2],sal:{[w1]:-.2}},g:"Voters respect the conviction.",b:"You're painted as out of touch."},
 {a:`Change the subject to ${ISS[best].n}`,h:"Fight on your best ground.",fx:{sal:{[best]:.5},n:[.2,1]},g:"The conversation shifts your way.",b:"Reporters keep asking about the other issues."},
 {a:"Stand firm on everything",h:"Steady. Donors like consistency.",fx:{don:3,n:[0,1]},g:"Consistency becomes your brand.",b:"Your numbers keep sagging."}]}}},
whitepaper:{gen:()=>{const st=P().st;const ks=IK.slice().sort(()=>Math.random()-.5).slice(0,4);
 return {t:"Release a detailed policy plan",s:"Your policy shop has four plans ready. Releasing one makes that issue bigger in the race. Pick one where voters agree with you.",o:ks.map(k=>{const f=fitOf(st,k);return {a:`${ISS[k].n}: ${ISS[k].o[st[k]]}`,h:`National fit: ${f>.12?"strong":f>.02?"decent":f>-.02?"neutral":"poor"}. Costs $2M.`,cost:2,fx:{sal:{[k]:.6},don:3,n:[f*4,1.2]},g:"Policy experts praise the plan, and the issue heats up.",b:"Critics shred the numbers in the plan."}}).concat([{a:"Hold the plans for now",h:"Save the money. No change.",fx:{n:[0,.4]},g:"You keep your powder dry.",b:"Reporters ask where your plans are."}])}}},
donorrevolt:{t:"Donor revolt",s:"After a rough stretch, your top bundlers threaten to sit out unless you change course.",o:[
 {a:"Private calls to reassure them",h:"Calm the money people.",fx:{don:[8,6]},g:"Most of them stay on board.",b:"Several bundlers walk anyway."},
 {a:"Shake up strategy the way they want",h:"Money back, base annoyed.",fx:{don:12,enth:-6,c:4},g:"The checks resume.",b:"Grassroots supporters call you a sellout."},
 {a:"Tell them off publicly",h:"Base loves it, money dries up.",fx:{enth:10,don:-15,n:[.5,2]},g:"'Can't be bought' becomes your slogan.",b:"Your bank account feels it immediately."},
 {a:"Replace them with small donors",h:"Slower, more loyal.",fx:{cs:[5,4],don:-5,enth:5},g:"Online donors fill the gap.",b:"It takes longer than you hoped."},
 {a:"Ignore the threats",h:"Call their bluff.",fx:{don:[-6,6]},g:"They were bluffing.",b:"They weren't bluffing."}]},
billionaire:{t:"A billionaire wants in",s:"A tech billionaire offers to fund a $25 million super PAC for you, with a few 'policy priorities' attached.",o:[
 {a:"Take the money and the priorities",h:"Huge cash, real strings.",fx:{c:20,heat:2.5,n:[-.5,1.5]},g:"Your ads are suddenly everywhere.",b:"Reporters dig into the strings."},
 {a:"Accept quietly, no promises",h:"Some money, some risk.",fx:{cs:[10,6],heat:1},g:"The PAC launches without fanfare.",b:"He gives less without the promises."},
 {a:"Refuse loudly: 'No strings'",h:"Base cred, no cash.",fx:{enth:8,n:[.5,1.5],don:-3},g:"Voters love the independence.",b:"Nobody notices, and the money goes to {rival}."},
 {a:"Ask him to fund field offices instead",h:"Organization boost.",fx:{org:[14,5],heat:.5},g:"Twenty new field offices open.",b:"The offices are poorly run."},
 {a:"Send him to {rival}",h:"Hope he burns them.",fx:{r:[.5,1.5],heat:-.5},g:"His strings become {rival}'s headache.",b:"{rival} gets richer."}]},
fec:{t:"FEC complaint",s:"A watchdog group files a campaign finance complaint over your joint fundraising with a super PAC.",o:[
 {a:"Pay a settlement quickly",h:"Costs money, ends it.",cost:3,fx:{heat:-1},g:"Story over in a day.",b:"Settling looks like admitting guilt."},
 {a:"Fight it with top lawyers",h:"Expensive, slow.",cost:5,fx:{burn:.3,heat:[0,1.5]},g:"The complaint is dismissed.",b:"Legal bills keep piling up."},
 {a:"Blame a junior staffer",h:"Cheap, ugly.",fx:{heat:[0,2],org:-5},g:"The story moves on.",b:"The staffer talks to the press."},
 {a:"Fundraise off the 'witch hunt'",h:"Turn it into cash.",fx:{cs:[6,3],heat:1.5,enth:3},g:"Donors rally to you.",b:"It keeps the story alive."},
 {a:"Ignore it",h:"Hope no one cares.",fx:{heat:[1,2]},g:"No one cares.",b:"It becomes a debate question."}]},
burnrate:{t:"Burn rate crisis",s:"Your finance director warns you're spending far faster than you're raising money.",o:[
 {a:"Lay off staff",h:"Saves money, weakens the field operation.",fx:{burn:-1.2,org:-10,heat:.5},g:"The books balance.",b:"Laid-off staffers leak to reporters."},
 {a:"Cut the TV ad budget",h:"Saves money, less visibility.",fx:{burn:-.8,n:[-.6,.6]},g:"Voters barely notice.",b:"Rivals fill the airwaves."},
 {a:"Take out a bank loan",h:"Cash now, debt later.",fx:{c:10,burn:.3,don:-3},g:"The campaign keeps rolling.",b:"Reporters notice the debt."},
 {a:"Double down: spend to win",h:"Go all in.",fx:{burn:.8,org:6,n:[.5,1.5]},g:"The investment pays off.",b:"The money's gone and the numbers didn't move."},
 {a:"Share costs with an allied PAC",h:"Legal gray area.",fx:{burn:-.8,heat:[1,1.5]},g:"Costs drop by a third.",b:"Watchdogs start asking questions."}]},
crypto:{t:"Crypto donors come calling",s:"Crypto executives offer a wave of donations if you'll speak at their conference.",o:[
 {a:"Headline the conference",h:"Big money, new voters.",fx:{cs:[9,5],n:[.3,1.5],enth:3},g:"A record day of crypto donations.",b:"Prices crash the same week, and it's awkward."},
 {a:"Take donations, skip the stage",h:"Quiet money.",fx:{c:5},g:"Easy money.",b:"Smaller than promised."},
 {a:"Bitcoin policy speech",h:"Young-voter appeal.",fx:{enth:6,n:[.5,2]},g:"Young voters share your speech everywhere.",b:"Older voters are baffled."},
 {a:"Crypto-funded super PAC",h:"Lots of money, some risk.",fx:{c:12,heat:1.5},g:"The PAC is flush.",b:"The PAC's donors get scrutiny."},
 {a:"Decline",h:"No risk.",fx:{n:[.1,.4],don:2},g:"Traditional donors appreciate it.",b:"The money goes to {rival}."}]},
adrates:{t:"Ad rates spike",s:"TV ad prices are soaring ahead of the primaries. Your media buyer needs a decision.",o:[
 {a:"Prebook ad time now",h:"Expensive, locks in airtime.",cost:8,fx:{l:[3,1]},g:"You own the key ad slots.",b:"You overpaid for weak time slots."},
 {a:"Go digital-only",h:"Cheaper, younger audience.",cost:3,fx:{l:[1.5,1.5],enth:3},g:"Your online ads get great engagement.",b:"Older voters never see them."},
 {a:"Earned-media stunts",h:"Free coverage, unpredictable.",fx:{n:[.5,2.5]},g:"A stunt leads every newscast.",b:"The stunt gets mocked."},
 {a:"Radio and direct mail",h:"Old-school, reliable.",cost:4,fx:{l:[2,1]},g:"Rural voters hear you everywhere.",b:"Mail goes straight to the trash."},
 {a:"Go dark on TV this week",h:"Save money.",fx:{l:[-1.5,1],burn:-.4},g:"Nobody notices you went dark.",b:"Rivals own the airwaves."}]},
staffquit:{t:"A top aide quits and talks",s:"Your former communications director gives an interview describing chaos inside your campaign.",o:[
 {a:"Threaten legal action",h:"Shows strength, extends the story.",cost:2,fx:{heat:[1,1.5]},g:"The aide goes quiet.",b:"'Campaign threatens whistleblower' headlines."},
 {a:"Say nothing",h:"Let it fade.",fx:{heat:1.5},g:"It's gone by the weekend.",b:"More staffers come forward."},
 {a:"Preempt with your own interview",h:"Tell your side.",fx:{n:[.3,2],heat:-.5},g:"You come off as candid.",b:"You get defensive on air."},
 {a:"Promote a loyal deputy",h:"Rally the team.",fx:{org:-3,enth:4},g:"Morale rebounds.",b:"The deputy is in over their head."},
 {a:"Hire a big-name replacement",h:"Costs money, steadies the ship.",cost:4,fx:{org:8,burn:.3},g:"The new hire steadies the ship.",b:"The hire clashes with staff."}]},
volunteers:{t:"Volunteer surge",s:"Thousands of new volunteers signed up this week. How do you use them?",o:[
 {a:"Train them as precinct captains",h:"Organization for the long run.",cost:3,fx:{org:[12,4]},g:"Your organization doubles in size.",b:"Training is chaotic."},
 {a:"Pack your rallies",h:"Enthusiasm.",fx:{enth:[8,4]},g:"Crowds look massive.",b:"The rallies feel staged."},
 {a:"Send them to the next states",h:"Immediate local lift.",fx:{l:[3,1.5],org:3},g:"Doors get knocked everywhere.",b:"Volunteers get lost in unfamiliar towns."},
 {a:"Build a volunteer app",h:"Costs money, data payoff.",cost:4,fx:{org:8,enth:3},g:"The app goes viral among supporters.",b:"The app crashes on launch day."},
 {a:"Ask them for donations",h:"Cash, small morale cost.",fx:{cs:[6,3],enth:-3},g:"A surprise cash bump.",b:"Volunteers feel used."}]},
rivalscandal:{t:"Rival scandal",s:"{rival} is hit by a damaging story about an old business deal.",o:[
 {a:"Pile on",h:"Kick them while down.",fx:{r:[-2.5,1],n:[-.2,1.5]},g:"{rival}'s numbers crater.",b:"Voters think you're piling on."},
 {a:"Stay classy",h:"Look presidential.",fx:{n:[.6,1],don:3},g:"You look like the adult in the race.",b:"You miss the opening."},
 {a:"Fundraise off it",h:"Pitch donors on electability.",fx:{c:6,don:3},g:"Donors call you the safer bet.",b:"Looks opportunistic."},
 {a:"Quietly amplify through allies",h:"Deniable damage.",fx:{r:[-1.8,1],heat:[1,1]},g:"The story runs another week.",b:"Your fingerprints are found."},
 {a:"Defend them",h:"Unusual. Earns respect.",fx:{n:[.3,2],t:.05},g:"Even critics praise your decency.",b:"Your own base is confused."}]},
health:{t:"Health rumor",s:"A tabloid claims you've been hiding a health problem. It's thin, but it's spreading.",o:[
 {a:"Release your medical records",h:"Kill it with facts.",fx:{heat:-1,n:[.3,.6]},g:"Doctors say you're fit as a fiddle.",b:"Critics pick at the details."},
 {a:"Run 5 miles on camera",h:"Showmanship.",fx:{n:[.8,2],enth:3},g:"The video is everywhere.",b:"You stumble at mile four."},
 {a:"Joke about it",h:"Laugh it off.",fx:{n:[.3,1.5]},g:"Great line.",b:"Looks dismissive."},
 {a:"Sue the tabloid",h:"Aggressive.",cost:2,fx:{heat:[0,1.5]},g:"They retract the story.",b:"The lawsuit keeps the story alive."},
 {a:"Ignore it",h:"Starve it of oxygen.",fx:{heat:1.5},g:"It dies quietly.",b:"It spreads on social media."}]},
straw:{t:"State party straw poll",s:"A state party is holding a straw poll at its summer dinner. The press will treat the result as a test of strength.",o:[
 {a:"Bus in supporters",h:"Costly, shows strength.",cost:4,fx:{enth:[6,4],n:[.5,1.5]},g:"You win the straw poll going away.",b:"You still lose, and it's embarrassing."},
 {a:"Give the keynote",h:"Win the room.",fx:{n:[.6,1.5]},g:"Standing ovation.",b:"Lukewarm reception."},
 {a:"Use it to test your turnout machine",h:"Organization practice.",fx:{org:6},g:"Your turnout machine works.",b:"Lots of glitches."},
 {a:"Skip it, call it meaningless",h:"Avoid a loss.",fx:{n:[-.3,.5]},g:"Nobody cares.",b:"Rivals say you're afraid."},
 {a:"Sell tables to donors",h:"Turn it into a fundraiser.",fx:{c:5,don:2},g:"A profitable night.",b:"Activists grumble about the donors."}]},
};
// short follow-ups after a debate
const DEBATE_MOMENTS={
interrupt:{t:"Debate moment: the interruption",s:"Mid-answer, {rival} cuts you off and talks over you. The crowd murmurs.",o:[
 {a:"Talk right over them",h:"Show strength.",fx:{n:[.5,2.5],enth:3},g:"You win the shouting match.",b:"It looks like a playground fight."},
 {a:"Wait, then deliver a zinger",h:"Timing is everything.",fx:{n:[1,2.5],r:[-.8,1]},g:"The line brings down the house.",b:"The zinger misses."},
 {a:"Appeal to the moderator",h:"Play by the rules.",fx:{n:[-.2,1]},g:"The moderator gives you extra time.",b:"You look whiny."},
 {a:"Laugh it off",h:"Likability.",fx:{n:[.5,1.2]},g:"Your easy laugh plays well.",b:"You look rattled."},
 {a:"Turn to the camera and ignore them",h:"Above the fray.",fx:{n:[.6,1.5]},g:"Viewers at home appreciate it.",b:"Pundits say you got bullied."}]},
quote:{t:"Debate moment: your own words",s:"The moderator reads back something you said years ago that cuts against your current position.",o:[
 {a:"'I changed my mind, here's why'",h:"Honest, risky.",fx:{n:[.5,2],heat:-.5},g:"Voters respect the honesty.",b:"Rivals pounce on the flip-flop."},
 {a:"Say it's taken out of context",h:"Standard defense.",fx:{n:[0,1.5],heat:.5},g:"It works.",b:"Fact-checkers say it's not out of context."},
 {a:"Attack the moderator",h:"Base pleaser.",fx:{n:[.4,2.5],enth:5,don:-2},g:"The crowd boos the moderator.",b:"It looks like a dodge."},
 {a:"Pivot to {rival}'s record",h:"Deflect.",fx:{n:[.2,1.5],r:[-.8,1]},g:"Now everyone's talking about {rival}.",b:"The moderator brings it back to you."},
 {a:"Apologize for it",h:"Humble.",fx:{n:[.2,1.2]},g:"A gracious moment.",b:"Seen as weak."}]},
hands:{t:"Debate moment: the show of hands",s:"'Raise your hand if you'll support the eventual nominee, whoever it is.'",o:[
 {a:"Hand up immediately",h:"Team player.",fx:{n:[.2,.6],t:.03,don:2},g:"Party leaders take note.",b:"Nobody notices."},
 {a:"Refuse to raise it",h:"Rebel moment.",fx:{n:[.3,3],enth:5,don:-4},g:"Your defiance is the image of the night.",b:"You look like a sore loser in waiting."},
 {a:"Hesitate, then raise it",h:"Awkward.",fx:{n:[-.4,1.5]},g:"The hesitation reads as thoughtful.",b:"The pause is turned into a meme."},
 {a:"Call it a silly question",h:"Mock the format.",fx:{n:[.3,2]},g:"The crowd laughs with you.",b:"The moderator scolds you."},
 {a:"Raise it and point at {rival}",h:"Showmanship.",fx:{n:[.5,2],r:[-.5,1]},g:"'You'll be voting for me' brings down the house.",b:"Cringe."}]},
closing:{t:"Debate moment: closing statement",s:"Ninety seconds left and millions are watching. What's your close?",o:[
 {a:"A personal family story",h:"Emotional.",fx:{n:[.8,1.8],enth:3},g:"There isn't a dry eye in the room.",b:"It feels manufactured."},
 {a:"A crisp three-point plan",h:"Substance.",fx:{n:[.5,1],don:3},g:"Clear and memorable.",b:"Dry."},
 {a:"Direct hit on {rival}",h:"Last word.",fx:{n:[.5,2.5],r:[-1,1.2]},g:"{rival} has no time to answer.",b:"A sour note to end on."},
 {a:"Optimistic vision",h:"Reagan mode.",fx:{n:[.7,1.5]},g:"It sounds like a nominee.",b:"Vague."},
 {a:"Ask viewers to donate now",h:"Money ask.",fx:{cs:[6,3],n:[-.2,.8]},g:"Your site crashes from donations.",b:"Cheesy."}]},
freeze:{t:"Debate moment: you blank",s:"Asked to name three agencies you'd cut, you can only remember two.",o:[
 {a:"Admit it and laugh",h:"Human moment.",fx:{n:[-.3,1.5]},g:"Your honesty is oddly endearing.",b:"'Oops' becomes your nickname."},
 {a:"Bluff a third one",h:"Risky.",fx:{n:[-.5,2.5],heat:1},g:"No one notices.",b:"The agency you named doesn't exist."},
 {a:"Pivot hard to your plan",h:"Recover.",fx:{n:[0,1.2]},g:"You recover smoothly.",b:"Everyone saw the pivot."},
 {a:"Ask to come back to it",h:"Buy time.",fx:{n:[-.2,1]},g:"You nail it later in the night.",b:"The moderator never comes back."},
 {a:"Joke at your own expense",h:"Defuse.",fx:{n:[.2,1.8]},g:"Biggest laugh of the night.",b:"The joke makes it worse."}]},
lightning:{t:"Debate moment: lightning round",s:"Yes or no, no explanations: should the U.S. keep sending aid to Ukraine?",o:[
 {a:"Yes",h:"Hawks approve.",fx:{n:[0,2],reg:{NE:.03,S:-.02}},g:"Hawks and donors applaud.",b:"Boos from the crowd."},
 {a:"No",h:"Base applause.",fx:{n:[.2,2],reg:{S:.02,NE:-.02},enth:3},g:"Big applause.",b:"Donors wince."},
 {a:"Refuse the yes/no format",h:"Nuance.",fx:{n:[-.2,1.5]},g:"Viewers respect it.",b:"You look evasive."},
 {a:"'Only with an audit'",h:"Middle path.",fx:{n:[.4,1]},g:"Smart answer.",b:"The moderator cuts you off."},
 {a:"Answer with a joke",h:"Light touch.",fx:{n:[.2,2]},g:"Laughs all around.",b:"It's a serious topic and you look flippant."}]},
};
// breaking news that can follow your main decision
const FLASH={
viral:{t:"Breaking: a clip of you goes viral",s:"A supporter's video of you helping a stranded driver is everywhere.",o:[
 {a:"Share it everywhere",h:"Ride the wave.",fx:{n:[.6,1.2],enth:3},g:"Millions of views.",b:"People call it staged."},
 {a:"Turn it into an ad",h:"Costs money.",cost:3,fx:{l:[2.5,1]},g:"The ad is a hit.",b:"Exploitative, critics say."},
 {a:"Fundraise off it",h:"Cash in.",fx:{cs:[5,3]},g:"Donations pour in.",b:"Tacky."},
 {a:"Stay humble",h:"Let it speak.",fx:{n:[.4,.6]},g:"Humility plays well.",b:"The moment passes."},
 {a:"Invite the driver on stage",h:"Feel-good moment.",fx:{n:[.5,1.8]},g:"Great TV.",b:"The driver backs a rival."}]},
surge:{t:"Breaking: a poll shows you surging",s:"A new poll has you climbing fast in the next states.",o:[
 {a:"Pour money into those states",h:"Press the advantage.",cost:5,fx:{l:[3,1]},g:"The surge holds.",b:"The poll was an outlier."},
 {a:"Tout it to donors",h:"Momentum money.",fx:{cs:[6,3],don:4},g:"Donors pile in.",b:"Donors wait for a second poll."},
 {a:"Lower expectations",h:"Beat the spin.",fx:{l:[1,1]},g:"A beat-the-spread win looks bigger.",b:"Looks falsely modest."},
 {a:"Do a victory-lap interview",h:"Media buzz.",fx:{n:[.5,1.5]},g:"Momentum narrative takes hold.",b:"Premature."},
 {a:"Ignore polls",h:"Focus.",fx:{org:3},g:"Your team stays focused.",b:"Missed opportunity."}]},
snow:{t:"Breaking: storm on election eve",s:"A storm will hit the next voting states on election day. Turnout could crater.",o:[
 {a:"Charter buses for supporters",h:"Costs money, turnout edge.",cost:3,fx:{l:[2.5,1]},g:"Your voters get there.",b:"The buses get stuck."},
 {a:"Robocall blitz",h:"Cheap reminder.",cost:1,fx:{l:[1,1]},g:"Reminders work.",b:"Voters hang up."},
 {a:"Lean on your organization",h:"Uses your ground game.",fx:{orgplay:1},g:"Your precinct captains deliver.",b:"Your organization isn't ready."},
 {a:"Urge people to stay safe",h:"Responsible.",fx:{n:[.3,.5],l:[-.5,1]},g:"Seen as caring.",b:"Turnout drops."},
 {a:"Rally in the snow",h:"Fire up the base.",fx:{enth:[5,4],l:[1.5,2]},g:"Iconic images.",b:"Nobody comes."}]},
endorse:{t:"Breaking: a controversial endorsement",s:"A polarizing online influencer announces support for you.",o:[
 {a:"Welcome it",h:"Energy, with baggage.",fx:{enth:6,heat:2,n:[0,2.5]},g:"Their followers flood your rallies.",b:"Old posts of theirs resurface."},
 {a:"Politely decline",h:"Safe.",fx:{n:[.2,.6],enth:-2},g:"Moderates appreciate it.",b:"Their fans turn on you."},
 {a:"Say nothing",h:"Let it ride.",fx:{heat:1},g:"No harm done.",b:"Reporters demand an answer."},
 {a:"Denounce them",h:"Strong stand.",fx:{n:[.5,2],enth:-4,don:3},g:"Praised for principle.",b:"The base calls you weak."},
 {a:"Accept privately",h:"Quiet benefit.",fx:{enth:3,heat:1},g:"Quiet boost.",b:"The private call leaks."}]},
memo:{t:"Breaking: internal memo leaks",s:"A memo laying out your plan to 'destroy' {rival} is on every network.",o:[
 {a:"Own it: 'That's politics'",h:"Brazen.",fx:{n:[.2,2],enth:3},g:"Voters shrug.",b:"Looks nasty."},
 {a:"Fire whoever leaked it",h:"Discipline.",fx:{org:-3,heat:-.5},g:"The leaks stop.",b:"More leaks follow."},
 {a:"Apologize to {rival}",h:"Gracious.",fx:{n:[.3,1]},g:"Classy.",b:"Weak."},
 {a:"Claim it's fake",h:"Risky.",fx:{heat:[1,2]},g:"Doubts spread.",b:"It's authenticated within hours."},
 {a:"Fundraise off the 'leaker'",h:"Spin.",fx:{cs:[4,3],heat:.5},g:"Donors rally.",b:"Bizarre."}]},
pac:{t:"Breaking: your super PAC goes rogue",s:"An allied super PAC runs a nasty ad you didn't approve.",o:[
 {a:"Disavow it",h:"Clean hands.",fx:{heat:-.5,n:[0,.8]},g:"Praised for decency.",b:"No one believes you."},
 {a:"Stay silent",h:"Let it work.",fx:{r:[-1,1],heat:1},g:"The ad works.",b:"It backfires on you."},
 {a:"Demand they pull it",h:"Public fight.",fx:{don:-3,n:[.3,1]},g:"Ad pulled.",b:"The PAC refuses publicly."},
 {a:"Coordinate more closely (gray area)",h:"Risky.",fx:{c:6,heat:2},g:"Better ads from now on.",b:"Watchdogs file complaints."},
 {a:"Joke about it",h:"Defuse.",fx:{n:[.2,1.2]},g:"Defused.",b:"Flippant."}]},
};
// world events: lane effects in national pts
const WORLD=[
 {t:"Gas prices spike nationwide",iss:{tariffs:.5,spend:.3},fx:{Populist:1.5,Libertarian:1,Establishment:-1}},
 {t:"New escalation in the Iran conflict",iss:{war:1},fx:{Hawk:2,Libertarian:1.5,Moderate:-.5}},
 {t:"Ceasefire announced in the Middle East",iss:{war:-.4},fx:{Hawk:1,MAGA:1}},
 {t:"Stock market slides 8% in a week",iss:{tariffs:.8},fx:{Establishment:-1.5,Populist:1.5,Libertarian:1}},
 {t:"Border crossings surge in the news",iss:{immig:1},fx:{MAGA:2,Conservative:1,Moderate:-1}},
 {t:"Trump's approval dips to a new low",fx:{MAGA:-1.5,Moderate:1.5,Libertarian:1}},
 {t:"Trump's approval rebounds",fx:{MAGA:1.5,Moderate:-1}},
 {t:"Big Supreme Court ruling energizes conservatives",iss:{abortion:1},fx:{Conservative:2,MAGA:.5}},
 {t:"Government shutdown fight in Congress",iss:{spend:.8},fx:{Libertarian:1.5,Establishment:-1}},
 {t:"Health and food-safety scare dominates news",fx:{Populist:2}},
 {t:"Tensions flare in the Taiwan Strait",iss:{ukraine:.5,war:.3},fx:{Hawk:2,Establishment:1}},
 {t:"Big Tech censorship scandal breaks",iss:{tech:1},fx:{Populist:1.5,MAGA:1}},
 {t:"Strong jobs report",fx:{Establishment:1,MAGA:1}},
 {t:"Massive spending bill passes the Democratic Congress",iss:{spend:1},fx:{Libertarian:2,Conservative:1}},
 {t:"Inflation ticks back up",iss:{spend:.5,tariffs:.4},fx:{Populist:1,Libertarian:1,MAGA:-.5}},
 {t:"Bipartisan deal draws conservative backlash",fx:{Moderate:-1,Conservative:1.5,MAGA:1}},
];
WORLD.push({t:"Russia launches a new offensive in Ukraine",iss:{ukraine:1},fx:{Hawk:1.5,Libertarian:.5}},{t:"AI layoffs hit a major employer",iss:{tech:1},fx:{Populist:1.5}},{t:"A state passes a sweeping abortion ballot measure",iss:{abortion:.8},fx:{Conservative:1}});
const NEWS_GOOD=["{x} lands a major endorsement","{x} posts a record fundraising haul","{x} wins a cable debate on most scorecards","{x} draws an overflow crowd","{x}'s new ad goes viral"];
const NEWS_BAD=["{x} stumbles in a TV interview","{x} campaign hit by staff turmoil","Old remarks by {x} resurface","{x} burns through cash faster than expected","{x} gets booed at a forum"];

/* ---------- utils ---------- */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
const roll=x=>Array.isArray(x)?x[0]+gauss()*x[1]:(x||0);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fmtDate=d=>new Date(d+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"});
const sign=v=>(v>=0?"+":"")+v.toFixed(1);
const pick=a=>a[Math.floor(Math.random()*a.length)];
const contestsFor=r=>(ROUNDS[r].codes||[]).map(c=>C.find(x=>x.code===c));

/* ---------- state ---------- */
let S=null, setup=null;
const KEY="rt1216v7";
function freshSetup(){return {cands:DEFAULT_CANDS.map(c=>({...c,mods:{...c.mods},lane:LANE[c.id]||"Conservative"})),player:"vance",platform:{...LANE_ST.MAGA}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify({S,setup}))}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d)return d}catch(e){}return null}

function newGame(){
  const field=setup.cands.filter(c=>c.on);
  S={round:0,phase:"event",me:setup.player,trump:null,taff:0,cash:0,used:[],log:[],results:[],lastOutcome:null,ended:null,queue:[],
     org:40,enth:50,don:50,heat:0,burn:3,ledger:null,world:null,sig:null,sal:Object.fromEntries(IK.map(k=>[k,1])),
     c:field.map(c=>({id:c.id,name:c.name,role:c.role,home:c.home,lane:c.lane||LANE[c.id]||"Conservative",st:c.id===setup.player?{...setup.platform}:{...LANE_ST[c.lane||LANE[c.id]||"Conservative"]},nat:+c.poll||0.5,mods:{...c.mods},del:0,wins:0,active:true,local:{}}))};
  const me=P();
  // long shots get a small launch bump so they start in the conversation
  if(me.nat<5)me.nat=me.nat+ (5-me.nat)*.7;
  S.cash=Math.round(15+me.nat*0.6);
  S.org=clamp(35+me.nat*0.5,30,60); S.don=clamp(40+me.nat*0.6,40,70);
  S.ev=pickEvent(); news(`Campaign season opens. ${me.name} enters a field of ${S.c.length}.`);
  save(); render();
}
const P=()=>S.c.find(c=>c.id===S.me);
const act=()=>S.c.filter(c=>c.active);
const rival=()=>act().filter(c=>c.id!==S.me).sort((a,b)=>b.nat-a.nat)[0];
const weak=()=>act().filter(c=>c.id!==S.me).sort((a,b)=>a.nat-b.nat)[0];
function natShares(){const a=act(),t=a.reduce((s,c)=>s+c.nat,0)||1;const m={};S.c.forEach(c=>m[c.id]=c.active?c.nat/t*100:0);return m}
function news(t){S.log.unshift({w:ROUNDS[Math.min(S.round,ROUNDS.length-1)].label,t});S.log=S.log.slice(0,50)}

function pickEvent(){
  const R=ROUNDS[S.round];
  if(R.ev){const e=EV[R.ev];return {key:R.ev,...(e.gen?e.gen():e),...(R.debate?{debate:R.debate}:{})}}
  let keys=Object.keys(DECK).filter(k=>!S.used.includes(k));
  if(act().length<3)keys=keys.filter(k=>k!=="deal");
  if(S.round<7)keys=keys.filter(k=>k!=="debate2");
  if(!keys.length){S.used=[];keys=Object.keys(DECK)}
  const k=pick(keys);S.used.push(k);
  return {key:k,...(DECK[k].gen?DECK[k].gen():DECK[k])};
}
function fill(t){const r=rival(),w=weak();return t.replace(/\{rival\}/g,r?r.name:"your rival").replace(/\{weak\}/g,w?w.name:"a rival").replace(/\{needed\}/g,NEEDED.toLocaleString())}

/* ---------- choosing ---------- */
// Underdog edge: if you're behind the front-runner, good breaks count for more and bad ones for less.
const UNDER=()=>{const r=rival();return !!(r&&r.nat>P().nat)};
const boost=v=>UNDER()?(v>0?v*UNDERDOG_UP:v*UNDERDOG_DOWN):v;
const UNDERDOG_UP=1.6, UNDERDOG_DOWN=.65, SCRUTINY=1.3;
const METERS=["org","enth","don"];
function choose(i){
  const o=S.ev.o[i], fx=o.fx, me=P(), r=rival(), w=weak();
  if(o.cost)S.cash-=o.cost;
  const d={}; let good=true, score=0;
  if(fx.n){d.n=boost(roll(fx.n));if(fx.lead&&r&&me.nat>=r.nat)d.n+=fx.lead;me.nat=Math.max(.5,me.nat+d.n);score+=d.n}
  if(fx.r&&r){d.r=roll(fx.r);r.nat=Math.max(.5,r.nat+d.r);score-=d.r*.5}
  const codes=(ROUNDS[S.round]?.codes||[]);
  const addLocal=(code,v)=>{me.local[code]=(me.local[code]||0)+v};
  if(fx.l&&codes.length){const v=boost(roll(fx.l));codes.forEach(c=>addLocal(c,v));d.l=v;score+=v*.6}
  if(fx.loc){let tot=0,k=0;for(const[code,v]of Object.entries(fx.loc)){const x=boost(roll(v));addLocal(code,x);tot+=x;k++}d.l=(d.l||0)+tot/k;score+=tot/k*.6}
  if(fx.home){const x=roll(fx.home);addLocal(me.home,x);d.home=x;score+=x*.4}
  if(fx.orgplay&&codes.length){const v=(S.org-50)/8+gauss();codes.forEach(c=>addLocal(c,v));d.l=(d.l||0)+v;score+=v}
  if(fx.reg){for(const[k,v]of Object.entries(fx.reg))me.mods[k]=(me.mods[k]||0)+v;d.reg=fx.reg}
  if(fx.c){S.cash+=fx.c;d.c=fx.c}
  if(fx.cs){const x=Math.round(Math.max(0,roll(fx.cs)));S.cash+=x;d.c=(d.c||0)+x;score+=(x-fx.cs[0])/3}
  if(o.cost)d.c=(d.c||0)-o.cost;
  if(fx.t!==undefined){const x=roll(fx.t);S.taff=clamp(S.taff+x,-1,1);d.t=x}
  for(const m of METERS)if(fx[m]!==undefined){const x=roll(fx[m]);S[m]=clamp(S[m]+x,0,100);d[m]=x;score+=x*.04}
  if(fx.heat!==undefined){const x=roll(fx.heat);S.heat=clamp(S.heat+x,0,10);d.heat=x;score-=x*.3}
  if(fx.burn!==undefined){S.burn=clamp(S.burn+fx.burn,1,9);d.burn=fx.burn}
  if(fx.flip){const k=fx.flip,b=ISS[k].base,cur=me.st[k];const target=b>0.02?0:b<-0.02?2:1;me.st[k]=cur<target?cur+1:cur>target?cur-1:cur;d.flip=`${ISS[k].n}: now "${ISS[k].o[me.st[k]]}"`;if(S.sig===k)S.heat=clamp(S.heat+1,0,10)}
  if(fx.sig){S.sig=fx.sig;d.sig=ISS[fx.sig].n}
  if(fx.sal){for(const[k,v]of Object.entries(fx.sal))S.sal[k]=clamp(S.sal[k]+v,.3,3);d.sal=fx.sal}
  if(fx.weakhit&&w){w.nat=Math.max(.5,w.nat-fx.weakhit);d.w=-fx.weakhit}
  if(fx.pull&&w){
    const p=fx.pull+(w.nat<5?.1:0);
    if(Math.random()<p){dropOut(w,me);d.pulled=w.name;good=true;score+=3}else{good=false;score-=.5}
  }
  if(fx.conv!==undefined)S.convMod=(S.convMod||0)+roll(fx.conv);
  if(!fx.pull)good=score>=0.15;
  let text=fill(good?o.g:o.b);
  if(d.pulled)text=o.g.replace("{weak}",d.pulled);
  S.lastOutcome={a:fill(o.a),good,text,d,title:fill(S.ev.t)};
  news(`${me.name}: ${S.lastOutcome.a}. ${text}`);
  if(S.ev.key==="convention"){resolveConvention();return}
  // queue follow-ups
  if(S.ev.debate&&!S.ev.followup){const k=pick(Object.keys(DEBATE_MOMENTS));S.queue.push({key:k,followup:true,...DEBATE_MOMENTS[k]})}
  else if(!S.ev.followup&&Math.random()<.4){S.fused=S.fused||[];let ks=Object.keys(FLASH).filter(k=>!S.fused.includes(k)&&!(ROUNDS[S.round].pre&&(k==="snow"||k==="surge")));if(!ks.length){S.fused=[];ks=Object.keys(FLASH).filter(k=>!(ROUNDS[S.round].pre&&(k==="snow"||k==="surge")))}const k=pick(ks);S.fused.push(k);S.queue.push({key:k,followup:true,...FLASH[k]})}
  S.phase="outcome"; save(); render();
}
function nextDecision(){S.ev=S.queue.shift();S.phase="event";save();render()}

function dropOut(c,to){
  c.active=false;
  let target=to;
  if(!target){
    const others=act().filter(x=>x.id!==c.id);
    const same=others.filter(x=>x.lane===c.lane).sort((a,b)=>b.nat-a.nat);
    const top=others.slice().sort((a,b)=>b.nat-a.nat).slice(0,2);
    target=same.length&&Math.random()<.65?same[0]:(top.length?(Math.random()<.6?top[0]:top[top.length-1]):null);
  }
  if(target){target.nat+=c.nat*.6;news(`${c.name} suspends campaign and endorses ${target.name}.`)}
  else news(`${c.name} suspends campaign.`);
}

/* ---------- voting ---------- */
function runRound(){
  const R=ROUNDS[S.round], me=P();
  // world event
  S.world=null;
  if(Math.random()<.6){const w=pick(WORLD);S.world=w;
    act().forEach(c=>{const v=w.fx[c.lane]||0;c.nat=Math.max(.5,c.nat+v)});
    if(w.iss)for(const[k,v]of Object.entries(w.iss))S.sal[k]=clamp(S.sal[k]+v,.3,3);
    news(`NATIONAL NEWS: ${w.t}.`)}
  // hot issues cool off over time
  IK.forEach(k=>S.sal[k]=1+(S.sal[k]-1)*.8);
  // AI drift + news
  act().forEach(c=>{if(c.id!==S.me)c.nat=Math.max(.5,c.nat+gauss()*1.1)});
  // front-runner scrutiny: the leading rival takes more fire from the press and the field
  const fr=act().filter(c=>c.id!==S.me).sort((a,b)=>b.nat-a.nat)[0];
  if(fr&&fr.nat>me.nat&&fr.nat>15)fr.nat=Math.max(.5,fr.nat-SCRUTINY*(.6+Math.random()*.8));
  const ai=act().filter(c=>c.id!==S.me);
  if(ai.length&&Math.random()<.8){const x=pick(ai),g=Math.random()<.5,dv=1.5+Math.random()*2;
    x.nat=Math.max(.5,x.nat+(g?dv:-dv));news(pick(g?NEWS_GOOD:NEWS_BAD).replace("{x}",x.name))}
  // scandal heat drags you, then cools
  if(S.heat>0){me.nat=Math.max(.5,me.nat-S.heat*.12);S.heat=Math.max(0,S.heat*.6-.2)}
  // money: fundraising and payroll
  const raised=Math.round((2+natShares()[me.id]*.12)*(.4+S.don/100)+(S.enth-50)/25);
  const spent=Math.round(S.burn*10)/10;
  S.cash=Math.round((S.cash+Math.max(0,raised)-spent)*10)/10;
  S.ledger={raised:Math.max(0,raised),spent,debt:false};
  if(S.cash<0){S.ledger.debt=true;me.nat=Math.max(.5,me.nat-1);S.don=clamp(S.don-6,0,100);S.org=clamp(S.org-5,0,100);S.enth=clamp(S.enth-3,0,100);
    news(`${me.name}'s campaign is in debt. Staff go unpaid and donors get nervous.`)}
  if(R.pre){afterRound([]);return}
  const res=[];
  for(const st of contestsFor(S.round)){
    const sc={};
    act().forEach(c=>{
      let v=c.nat*(1+(c.mods[st.reg]||0));
      if(c.home===st.code)v+=8;
      v+=Math.min(10,c.wins*1.2);
      v+=c.local[st.code]||0;
      if(S.trump===c.id)v+=2;
      let pf=0;IK.forEach(k=>{pf+=S.sal[k]*fitOf(c.st,k,st.reg)*(c.id===S.me&&S.sig===k?2:1)});v+=pf*2.5;
      if(c.id===S.me){v+=(S.org-50)*(CAUCUS.has(st.code)?.1:.05)+(S.enth-50)*(CAUCUS.has(st.code)?.08:.03)}
      v+=gauss()*3.5;
      sc[c.id]=Math.max(.3,v);
    });
    const tot=Object.values(sc).reduce((a,b)=>a+b,0);
    const sh={};for(const k in sc)sh[k]=sc[k]/tot;
    const del=allocate(st,sh);
    let win=null,mx=-1;for(const k in sh)if(sh[k]>mx){mx=sh[k];win=k}
    S.c.find(c=>c.id===win).wins++;
    for(const k in del)S.c.find(c=>c.id===k).del+=del[k];
    res.push({st,sh,del,win});
  }
  S.hist=S.hist||[];res.forEach(r=>S.hist.push({name:r.st.name,del:r.st.del,win:r.win}));
  const won={};res.forEach(r=>won[r.win]=(won[r.win]||0)+r.st.del);
  for(const k in won){const c=S.c.find(x=>x.id===k);c.nat+=Math.min(3,.6+won[k]/120)}
  const myW=res.filter(r=>r.win===S.me).length;
  if(myW){S.don=clamp(S.don+3*myW,0,100);S.enth=clamp(S.enth+2+myW,0,100)}else{S.don=clamp(S.don-4,0,100);S.enth=clamp(S.enth-3,0,100)}
  afterRound(res);
}
function allocate(st,sh){
  const ids=Object.keys(sh),out={};ids.forEach(i=>out[i]=0);
  let max=0,lead=null;ids.forEach(i=>{if(sh[i]>max){max=sh[i];lead=i}});
  if(st.rule==="W"||(st.rule==="H"&&max>.5)){out[lead]=st.del;return out}
  const thr=max<st.thr?0:st.thr;
  const q=ids.filter(i=>sh[i]>=thr),qs=q.reduce((a,i)=>a+sh[i],0);
  let given=0;q.forEach(i=>{if(i!==lead){out[i]=Math.floor(st.del*sh[i]/qs);given+=out[i]}});
  out[lead]=st.del-given;return out;
}
function afterRound(res){
  S.results=res;
  const R=ROUNDS[S.round];
  if(res.length){
    const meWins=res.filter(r=>r.win===S.me).length;
    const big=res.slice().sort((a,b)=>b.st.del-a.st.del)[0];
    news(res.length===1?`${S.c.find(c=>c.id===big.win).name} wins ${big.st.name}.`:`${R.label}: ${P().name} wins ${meWins} of ${res.length}. ${S.c.find(c=>c.id===big.win).name} takes ${big.st.name}.`);
  }
  if(!S.trump&&R.trump)trumpCheck();
  const sh=natShares(), ai=act().filter(c=>c.id!==S.me);
  if(S.round>=7){
    const lim=S.round>=15?12:S.round>=13?7:S.round>=10?4:2.5;
    const leaderDel=Math.max(...act().map(c=>c.del));
    ai.sort((a,b)=>a.nat-b.nat).forEach(c=>{
      if(act().length<=2)return;
      if(sh[c.id]<lim&&c.del<leaderDel*.5)dropOut(c);
    });
  }
  const cl=S.c.find(c=>c.del>=NEEDED);
  if(cl)S.ended={type:cl.id===S.me?"win":"lose",who:cl.name,whoId:cl.id,when:R.label,date:(contestsFor(S.round)[0]||{}).date};
  S.phase="results"; save(); render();
}
function trumpCheck(){
  // Trump wants the voters to decide: endorsement is rare, and mostly comes late for a clear delegate leader.
  const me=P(), ranked=act().slice().sort((a,b)=>b.del-a.del||b.nat-a.nat);
  const leader=ranked[0], second=ranked[1];
  const allocated=S.c.reduce((a,c)=>a+c.del,0)||1;
  const dominant=leader&&leader.del/allocated>.55&&leader.del>(second?second.del*2:0)&&S.round>=13;
  const myRank=ranked.findIndex(c=>c.id===S.me);
  let pMe=clamp(.01+Math.max(0,S.taff)*.1,0,.12)*(myRank===0?1:myRank===1?.5:.15);
  if(dominant&&leader.id===S.me)pMe+=.12+Math.max(0,S.taff)*.15;
  if(Math.random()<pMe){S.trump=S.me;me.nat+=5;news(`BREAKING: President Trump endorses ${me.name}, saying it's 'time to unite.'`);return}
  if(dominant&&leader.id!==S.me&&Math.random()<.15){S.trump=leader.id;leader.nat+=5;news(`BREAKING: President Trump endorses ${leader.name}, saying it's 'time to unite.'`);return}
  news(pick(["President Trump: 'I'm letting the voters decide. Great candidates.'","Trump stays neutral: 'They're all very good, some more than others.'","Asked about an endorsement, Trump says 'we'll see what happens.'"]));
}
function nextRound(){
  if(S.ended){render();return}
  S.round++;S.queue=[];
  if(S.round>=ROUNDS.length){S.ev={key:"convention",...EV.convention};S.phase="event";S.convMod=0;save();render();return}
  S.ev=pickEvent();S.phase="event";S.lastOutcome=null;save();render();
}
function resolveConvention(){
  const top=act().slice().sort((a,b)=>b.del-a.del), me=P();
  const myRank=top.findIndex(c=>c.id===S.me);
  const sumTop=top.slice(0,2).reduce((a,c)=>a+c.del,0)||1;
  let p=myRank<=1?me.del/sumTop:me.del/sumTop*.5;
  p=clamp(p+(S.convMod||0)+(S.trump===S.me?.08:0)+(S.org-50)/500,.02,.95);
  const win=Math.random()<p, other=top.find(c=>c.id!==S.me);
  S.ended={type:win?"win":"lose",who:win?me.name:other.name,whoId:win?me.id:other.id,when:"the convention floor",conv:true,p};
  news(win?`${me.name} wins the nomination on the convention floor.`:`${other.name} wins the nomination on the convention floor.`);
  S.phase="results";S.results=[];save();render();
}

/* ---------- render ---------- */
function meter(label,v,max,txt,cls){return `<div class="meter"><small>${label}</small><span class="mtrack"><span class="mfill ${cls||""}" style="width:${clamp(v/max*100,0,100)}%"></span></span><b>${txt}</b></div>`}
function trumpTxt(){const t=S.taff;return t>.5?"Warm":t>.15?"Friendly":t>-.15?"Neutral":t>-.5?"Cool":"Frosty"}
function render(){
  const app=$("#app");
  if(!S){renderSetup(app);return}
  const R=ROUNDS[Math.min(S.round,ROUNDS.length-1)];
  $("#dateline").textContent=S.ev?.key==="convention"?"Republican National Convention":R.label+(R.codes?" · "+fmtDate(contestsFor(S.round)[0].date)+", 2028":"");
  $("#ticker").textContent=S.log[0]?.t||"";
  const me=P(), sh=natShares();
  const stats=`<div class="stats">
    <div><small>You</small><strong style="font-size:20px">${esc(me.name)}</strong></div>
    <div><small>National poll</small><strong>${sh[me.id].toFixed(1)}%</strong></div>
    <div><small>Delegates</small><strong>${me.del.toLocaleString()}<span class="muted" style="font-size:16px"> / ${NEEDED.toLocaleString()}</span></strong></div>
    <div><small>Cash</small><strong class="${S.cash<0?"down":""}">${S.cash<0?"−":""}$${Math.abs(Math.round(S.cash))}M</strong></div></div>
    <div class="meters">
      ${meter("Organization",S.org,100,Math.round(S.org))}
      ${meter("Enthusiasm",S.enth,100,Math.round(S.enth))}
      ${meter("Donor confidence",S.don,100,Math.round(S.don))}
      ${meter("Scandal heat",S.heat,10,S.heat<.5?"None":S.heat.toFixed(1),"hot")}
      ${meter("Spending / round",S.burn,9,"$"+S.burn.toFixed(1)+"M","hot")}
      ${meter("Trump relationship",S.taff+1,2,trumpTxt(),"gold")}
    </div>`;
  let main="";
  if(S.showEnd||(S.ended&&S.phase==="results"&&!S.results.length)){main=endHTML()}
  else if(S.phase==="event"){
    const ev=S.ev, isConv=ev.key==="convention";
    const up=R.codes&&!isConv&&!ev.followup?`<div class="pillrow">${contestsFor(S.round).map(c=>`<span class="pill">${c.code} · ${c.del} del · ${c.rule==="W"?"WTA":c.rule==="H"?"Hybrid":"Prop"}${CAUCUS.has(c.code)?" · caucus":""}</span>`).join("")}</div>`:"";
    const eyebrow=isConv?"Final act":ev.followup?(DEBATE_MOMENTS[ev.key]?"Live from the debate stage":"Breaking news"):R.pre?"Before the voting · "+R.label:"Up next: "+R.label;
    main=`<div class="eyebrow">${eyebrow}${ev.debate&&!ev.followup?" · "+esc(ev.debate||R.debate):""}</div>
      <h2>${esc(fill(ev.t))}</h2>${up}
      <p class="lede">${esc(fill(ev.s))}</p>
      <div class="opts">${ev.o.map((o,i)=>{const dis=o.cost&&S.cash<o.cost;const rk=riskOf(o.fx);
        return `<button class="opt" data-i="${i}" ${dis?"disabled":""}><span class="n">${i+1}</span><span><span class="t">${esc(fill(o.a))}</span><span class="risk ${rk[0]}">${rk[1]}</span><br><span class="h">${esc(fill(o.h))}</span></span><span class="cost">${o.cost?"−$"+o.cost+"M":""}</span></button>`}).join("")}</div>`;
  } else if(S.phase==="outcome"){
    const o=S.lastOutcome,d=o.d,parts=[];
    const chip=(v,lab,inv)=>parts.push(`<span class="${(inv?-v:v)>=0?"up":"down"}">${lab}</span>`);
    if(d.n!==undefined)chip(d.n,`National ${sign(d.n)} pts`);
    if(d.l!==undefined)chip(d.l,`Upcoming states ${sign(d.l)} pts`);
    if(d.home!==undefined)chip(d.home,`Home state ${sign(d.home)}`);
    if(d.r!==undefined)chip(d.r,`${esc(rival()?.name||"Rival")} ${sign(d.r)} pts`,true);
    if(d.c)chip(d.c,`Cash ${d.c>=0?"+":"−"}$${Math.abs(d.c)}M`);
    if(d.org)chip(d.org,`Organization ${sign(d.org)}`);
    if(d.enth)chip(d.enth,`Enthusiasm ${sign(d.enth)}`);
    if(d.don)chip(d.don,`Donor confidence ${sign(d.don)}`);
    if(d.heat)chip(d.heat,`Scandal heat ${sign(d.heat)}`,true);
    if(d.burn)chip(d.burn,`Spending ${d.burn>0?"+":"−"}$${Math.abs(d.burn).toFixed(1)}M/round`,true);
    if(d.t)chip(d.t,`Trump relationship ${d.t>=0?"warmer":"cooler"}`);
    if(d.reg)parts.push(`<span>Regional: ${Object.entries(d.reg).map(([k,v])=>REGNAME[k]+" "+(v>=0?"+":"")+Math.round(v*100)+"%").join(", ")}</span>`);
    if(d.flip)parts.push(`<span class="down">Position change: ${esc(d.flip)}</span>`);
    if(d.sig)parts.push(`<span>Signature issue: <b>${esc(d.sig)}</b></span>`);
    if(d.sal)parts.push(`<span>${Object.entries(d.sal).map(([k,v])=>ISS[k].n+(v>=0?" heats up":" cools off")).join(", ")}</span>`);
    if(d.pulled)parts.push(`<span class="up">${esc(d.pulled)} out, endorses you</span>`);
    const R2=ROUNDS[S.round], more=S.queue.length;
    main=`<div class="eyebrow">${esc(o.title)}</div><h2>You chose: ${esc(o.a)}</h2>
      <div class="outcome stamp"><div class="verdict ${o.good?"up":"down"}">${o.good?"It worked":"It backfired"}</div><p>${esc(o.text)}</p><div class="deltas">${parts.join("")}</div></div>
      <button class="btn" id="${more?"more":"go"}">${more?(DEBATE_MOMENTS[S.queue[0].key]?"Next: a debate moment":"Next: breaking news"):R2.pre?"Advance the calendar":"Hold the vote"}</button>`;
  } else if(S.phase==="results"){
    const R2=ROUNDS[S.round];
    let tbl="";
    if(S.results.length){
      tbl=`<div class="tblwrap"><table><thead><tr><th>Contest</th><th>Winner</th><th class="num">Win %</th><th class="num">Your %</th><th class="num">Your del.</th></tr></thead><tbody>
      ${S.results.map(r=>{const wn=S.c.find(c=>c.id===r.win);return `<tr class="${r.win===S.me?"me":""}"><td>${esc(r.st.name)} <span class="muted">(${r.st.del})</span></td><td>${esc(wn.name)}</td><td class="num">${(r.sh[r.win]*100).toFixed(1)}</td><td class="num">${((r.sh[S.me]||0)*100).toFixed(1)}</td><td class="num">${r.del[S.me]||0}</td></tr>`}).join("")}
      </tbody></table></div>`;
    }
    const L=S.ledger;
    const ledger=L?`<div class="ledger"><span>Raised <b class="up">+$${L.raised}M</b></span><span>Payroll and ads <b class="down">−$${L.spent.toFixed(1)}M</b></span>${L.debt?`<span class="down"><b>In debt: polls, donors and staff suffer</b></span>`:""}${S.world?`<span>National news: <b>${esc(S.world.t)}</b></span>`:""}</div>`:"";
    const wins=S.results.filter(r=>r.win===S.me).length;
    main=`<div class="eyebrow">${R2.pre?R2.label:"Results · "+R2.label}</div>
      <h2>${R2.pre?"The calendar turns":S.results.length===1?(S.results[0].win===S.me?"You win "+S.results[0].st.name:esc(S.c.find(c=>c.id===S.results[0].win).name)+" wins "+S.results[0].st.name):`You win ${wins} of ${S.results.length}`}</h2>
      ${ledger}${tbl}
      <div class="row" style="margin-top:16px">${S.ended?`<button class="btn" id="end">See the outcome</button>`:`<button class="btn" id="next">${S.round+1>=ROUNDS.length?"Go to the convention":"Next: "+ROUNDS[S.round+1].label}</button>`}</div>`;
  }
  const side=`<aside class="side">
    <section class="panel"><h3>Delegates</h3><div class="bars">${S.c.slice().sort((a,b)=>b.del-a.del).map(c=>barHTML(c,c.del,Math.max(NEEDED,...S.c.map(x=>x.del)),c.del.toLocaleString(),true)).join("")}</div>
    <p class="muted" style="font-size:12px;margin-top:6px">Gold line = ${NEEDED.toLocaleString()} needed of ${TOTAL.toLocaleString()}.</p></section>
    <section class="panel"><h3>National poll</h3><div class="bars">${S.c.slice().sort((a,b)=>sh[b.id]-sh[a.id]).map(c=>barHTML(c,sh[c.id],60,c.active?sh[c.id].toFixed(1)+"%":"out")).join("")}</div>
    <p class="muted" style="font-size:12px;margin-top:6px">Trump endorsement: <b>${S.trump?esc(S.c.find(c=>c.id===S.trump).name):"none, letting the voters decide"}</b></p></section>
    <section class="panel"><h3>Your platform</h3>${platformHTML()}</section>
    <section class="panel"><h3>The wire</h3><div class="log">${S.log.map(l=>`<div><time>${esc(l.w)}</time>${esc(l.t)}</div>`).join("")}</div></section>
    <button class="btn ghost" id="restart">New game</button>
  </aside>`;
  app.innerHTML=`${stats}<div class="grid"><div class="panel">${main}</div>${side}</div>`;
  app.querySelectorAll(".opt").forEach(b=>b.onclick=()=>choose(+b.dataset.i));
  $("#go")&&($("#go").onclick=runRound);
  $("#more")&&($("#more").onclick=nextDecision);
  $("#next")&&($("#next").onclick=nextRound);
  $("#end")&&($("#end").onclick=()=>{S.showEnd=true;save();render()});
  $("#restart").onclick=()=>{S=null;save();render();window.scrollTo(0,0)};
  $("#again")&&($("#again").onclick=()=>{newGame();window.scrollTo(0,0)});
}
function platformHTML(){
  const me=P();
  return `<table class="plat"><tbody>${ISSUES.map(i=>{const f=fitOf(me.st,i.k),hot=S.sal[i.k]>1.3,cold=S.sal[i.k]<.75;
    const fc=f>.12?"up":f<-.02?"down":"muted",ft=f>.12?"Helps":f>.02?"Slight help":f>-.02?"Neutral":"Hurts";
    return `<tr><td><b>${esc(i.n)}</b>${S.sig===i.k?' <span class="pill">Signature</span>':""}${hot?' <span class="pill hotp">Hot</span>':""}${cold?' <span class="pill">Quiet</span>':""}<br><span class="muted">${esc(i.o[me.st[i.k]])}</span></td><td class="num ${fc}">${ft}</td></tr>`}).join("")}</tbody></table>
  <p class="muted" style="font-size:12px;margin-top:6px">Fit is with Republican voters nationally. Regions differ: the South leans hawkish and anti-abortion, the Northeast more moderate. Hot issues count for more.</p>`;
}
function riskOf(fx){
  let sd=0;["n","l","r","org","enth","don","heat"].forEach(k=>{if(Array.isArray(fx[k]))sd=Math.max(sd,k==="n"||k==="l"||k==="r"?fx[k][1]:fx[k][1]/3)});
  if(fx.loc)Object.values(fx.loc).forEach(v=>sd=Math.max(sd,v[1]));
  if(fx.pull)return fx.pull>=.5?["med","Coin flip"]:["high","Long shot"];
  if(fx.sig||fx.sal&&!fx.n)return ["med","Strategy"];
  if(fx.orgplay)return ["med","Depends on organization"];
  if(fx.conv!==undefined)return Array.isArray(fx.conv)?["high","Gamble"]:["low","Steady"];
  return sd>=3?["high","High risk"]:sd>=1.8?["med","Some risk"]:["low","Low risk"];
}
function barHTML(c,v,max,label,need){
  const w=clamp(v/max*100,0,100);
  return `<div class="bar ${c.id===S.me?"mine":""} ${c.active?"":"out"}"><span class="nm">${esc(c.name)}</span><span class="track"><span class="fill" style="width:${w}%"></span>${need?`<span class="needline" style="left:${NEEDED/max*100}%"></span>`:""}</span><span class="v">${label}</span></div>`;
}
function lastName(n){const p=n.replace(/,?\s+(Jr\.|Sr\.|II|III|IV)$/,"").split(" ");return p[p.length-1]}
function listJoin(a){return a.length<2?a.join(""):a.length===2?a.join(" and "):a.slice(0,-1).join(", ")+" and "+a[a.length-1]}
function frontPage(){
  const e=S.ended, W=S.c.find(c=>c.id===e.whoId)||S.c.find(c=>c.name===e.who), me=P(), L=lastName(W.name);
  const others=S.c.filter(c=>c.id!==W.id).sort((a,b)=>b.del-a.del), second=others[0];
  const myWins=(S.hist||[]).filter(h=>h.win===W.id).sort((a,b)=>b.del-a.del).map(h=>h.name);
  const big=myWins.slice(0,3);
  const dropped=S.c.filter(c=>!c.active).length;
  let d=e.date?new Date(e.date+"T12:00:00"):new Date("2028-07-15T12:00:00"); if(e.date)d.setDate(d.getDate()+1);
  const dateTxt=d.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"});
  const onDay=e.date?new Date(e.date+"T12:00:00").toLocaleDateString("en-US",{month:"long",day:"numeric"}):"";
  const head=e.conv?`${W.name} Wins Republican Nomination on Convention Floor`:`${W.name} Clinches Republican Nomination`;
  const deck=e.conv?`No candidate reached ${NEEDED.toLocaleString()} delegates in the primaries. ${L} prevails after a contested floor fight.`
    :`${L} passes the ${NEEDED.toLocaleString()}-delegate mark after ${W.wins} contest victories${second?(second.del>W.del*.6?`, ending a long fight with ${lastName(second.name)}`:`, well ahead of ${lastName(second.name)}`):""}.`;
  const p1=e.conv
    ?`${W.name} won the Republican presidential nomination on the floor of the party's national convention, ending a primary season in which no candidate reached the ${NEEDED.toLocaleString()} delegates needed to clinch. ${L} entered the convention with ${W.del.toLocaleString()} delegates${big.length?` and victories in ${listJoin(big)}`:""}.`
    :`${W.name} clinched the Republican presidential nomination on ${onDay}, when the ${e.when} results pushed the campaign past the ${NEEDED.toLocaleString()} delegates needed. ${L} has now won ${W.wins} contests${big.length?`, with the biggest prizes coming in ${listJoin(big)}`:""}, and holds ${W.del.toLocaleString()} delegates.`;
  const p2=second?`${second.name} finished second with ${second.del.toLocaleString()} delegates ${second.wins?`and ${second.wins} ${second.wins===1?"win":"wins"}`:"without winning a contest"}${second.active?", staying in the race to the end":", after suspending the campaign earlier in the year"}. The field opened with ${S.c.length} candidates${dropped?`, and ${dropped} dropped out along the way`:""}.`:"";
  const p3=S.trump===W.id?`President Trump, who had said for months that he would let the voters decide, endorsed ${L} late in the race, calling it "time to unite."`
    :S.trump?`${L} won despite President Trump's late endorsement of ${S.c.find(c=>c.id===S.trump).name}.`
    :`President Trump never endorsed a candidate, saying throughout the race that he would let the voters decide.`;
  const p4=W.id===S.me
    ?`The campaign ended the primaries with ${S.cash<0?`debts of $${Math.abs(Math.round(S.cash))} million`:`$${Math.round(S.cash)} million in the bank`}${S.sig?`, after making ${S.sig==="tech"?"Big Tech and AI":ISS[S.sig].n.replace("&","and").toLowerCase()} the center of its message`:""}. ${L} now turns to the general election in November.`
    :second&&second.id===me.id?`${L} now turns to the general election in November.`
    :`Among those who fell short was ${me.name}, who won ${me.wins} ${me.wins===1?"contest":"contests"} and ${me.del.toLocaleString()} delegates. ${L} now turns to the general election in November.`;
  return `<article class="paper stamp" aria-label="Newspaper front page">
    <div class="paper-top"><span>Late Edition</span><span>${esc(dateTxt)}</span><span>$4.00</span></div>
    <div class="paper-mast">The American Ledger</div>
    <div class="paper-rule"><span>Vol. CLXXVII</span><span>“All the Delegates Fit to Count”</span><span>No. 61,216</span></div>
    <h2 class="paper-head">${esc(head)}</h2>
    <p class="paper-deck">${esc(deck)}</p>
    <div class="paper-body">
      <p class="paper-by">By THE CAMPAIGN DESK</p>
      <p><span class="paper-dl">WASHINGTON —</span> ${esc(p1)}</p>
      ${p2?`<p>${esc(p2)}</p>`:""}
      <p>${esc(p3)}</p>
      <p>${esc(p4)}</p>
    </div>
  </article>`;
}
function endHTML(){
  const e=S.ended, me=P(), won=e.type==="win";
  const standings=S.c.slice().sort((a,b)=>b.del-a.del);
  return `<div class="eyebrow">${won?"You won the nomination":"Campaign over"}</div>
   ${frontPage()}
   <h3 style="margin-top:22px">Final standings</h3>
   <div class="tblwrap"><table><thead><tr><th>Candidate</th><th class="num">Delegates</th><th class="num">Wins</th><th>Status</th></tr></thead><tbody>
   ${standings.map(c=>`<tr class="${c.id===S.me?"me":""}"><td>${esc(c.name)}</td><td class="num">${c.del.toLocaleString()}</td><td class="num">${c.wins}</td><td>${c.active?"Finished":"Dropped out"}</td></tr>`).join("")}</tbody></table></div>
   ${e.conv?`<p class="muted" style="margin-top:8px">Your odds on the convention floor were about ${Math.round(e.p*100)}%.</p>`:""}
   <div class="row" style="margin-top:16px"><button class="btn" id="again">Play again, same field</button></div>`;
}

/* ---------- setup screen ---------- */
function renderSetup(app){
  if(!setup)setup=freshSetup();
  $("#dateline").textContent="Campaign desk";
  $("#ticker").textContent="Pick your field and your candidate to begin.";
  const field=setup.cands.filter(c=>c.on);
  const ok=field.length>=2&&field.some(c=>c.id===setup.player);
  app.innerHTML=`<div class="grid"><div class="panel">
   <div class="eyebrow">New campaign</div><h2>Build the field. Pick your candidate.</h2>
   <p class="lede">Check who's running, set their starting poll numbers, and press <b>Play</b> on the one you'll run as. You'll play ${ROUNDS.length} rounds, from spring 2027 to the last primaries in June 2028, with debates, breaking news and follow-up decisions along the way.</p>
   <div class="cands">${setup.cands.map((c,i)=>`<div class="cand ${c.on?"":"off"}">
     <input class="toggle" type="checkbox" id="on${i}" ${c.on?"checked":""} aria-label="${esc(c.name)} running">
     <label class="who" for="on${i}"><b>${esc(c.name)}</b><small>${esc(c.role)} · ${esc(c.home)} · ${esc(c.lane||LANE[c.id]||"")}</small></label>
     <input type="number" id="poll${i}" step="0.1" min="0.5" max="80" value="${c.poll}" aria-label="${esc(c.name)} starting poll %">
     <button class="play ${setup.player===c.id?"on":""}" data-i="${i}">${setup.player===c.id?"You":"Play"}</button></div>`).join("")}</div>
   <h3 style="margin-top:18px">Add a candidate</h3>
   <form class="addform" id="addf">
     <input id="aname" placeholder="Name" required aria-label="Name">
     <input id="apoll" type="number" step="0.1" min="0.5" placeholder="Poll %" required aria-label="Starting poll">
     <select id="ahome" aria-label="Home state">${STATECODES.map(s=>`<option>${s}</option>`).join("")}</select>
     <select id="areg" aria-label="Strongest region">${REGIONS.map(r=>`<option value="${r}">Strong in ${REGNAME[r]}</option>`).join("")}</select>
     <select id="alane" aria-label="Lane">${LANES.map(l=>`<option>${l}</option>`).join("")}</select>
     <button class="btn ghost" type="submit">Add</button>
   </form>
   <h3 style="margin-top:18px">Your platform</h3>
   <p class="muted" style="font-size:14px">These start at your candidate's usual positions. Change any of them. Positions that match Republican voters help you, but regions differ.</p>
   <div class="platform">${ISSUES.map(i=>{const f=fitOf(setup.platform,i.k);return `<label for="pl_${i.k}"><span>${esc(i.n)}</span><select id="pl_${i.k}">${i.o.map((o,j)=>`<option value="${j}" ${setup.platform[i.k]===j?"selected":""}>${esc(o)}</option>`).join("")}</select><em class="${f>.12?"up":f<-.02?"down":"muted"}">${f>.12?"Helps":f>.02?"Slight help":f>-.02?"Neutral":"Hurts"}</em></label>`}).join("")}</div>
   <div class="row" style="margin-top:20px"><button class="btn" id="start" ${ok?"":"disabled"}>Start the campaign</button>
   <button class="btn ghost" id="reset">Reset field</button></div>
   ${ok?"":`<p class="muted" style="margin-top:8px">Check at least two candidates and press Play on one who's running.</p>`}
  </div>
  <aside class="side"><section class="panel"><h3>How it plays</h3>
   <p>Each choice shows a risk level. Low-risk choices give small, steady gains. High-risk choices can swing your polls by several points either way.</p>
   <p><b>Your campaign's health:</b> organization helps most in caucus states, and enthusiasm brings out turnout. Donor confidence drives fundraising. Scandal heat drags your polls down until it cools. Every round you pay staff and ads, and if your cash goes negative, the campaign starts to suffer.</p>
   <p><b>Debates</b> come with a live moment that can swing the night. <b>Breaking news</b> can force a second decision before voters go to the polls.</p>
   <p><b>National news</b> helps or hurts candidates by lane (MAGA, Hawk, Libertarian and so on).</p>
   <p><b>Issues matter.</b> Your positions on seven issues are scored against what Republican voters want in each region. News makes issues hot or quiet. You can pick a signature issue, release policy plans, or change positions, which risks a flip-flop label.</p>
   <p><b>Trump lets the voters decide.</b> His endorsement is rare and mostly goes late, to a clear delegate leader he likes.</p>
   <p>Reach <b>${NEEDED.toLocaleString()}</b> of ${TOTAL.toLocaleString()} delegates to clinch. If no one does, it goes to the convention floor.</p>
  </section></aside></div>`;
  setup.cands.forEach((c,i)=>{
    $("#on"+i).onchange=e=>{c.on=e.target.checked;save();renderSetup(app)};
    $("#poll"+i).onchange=e=>{c.poll=Math.max(.5,+e.target.value||.5);save()};
  });
  app.querySelectorAll(".play").forEach(b=>b.onclick=()=>{const c=setup.cands[+b.dataset.i];c.on=true;setup.player=c.id;setup.platform={...LANE_ST[c.lane||LANE[c.id]||"Conservative"]};save();renderSetup(app)});
  ISSUES.forEach(i=>{$("#pl_"+i.k).onchange=e=>{setup.platform[i.k]=+e.target.value;save();renderSetup(app)}});
  $("#addf").onsubmit=e=>{e.preventDefault();const n=$("#aname").value.trim();if(!n)return;
    const mods={MW:0,NE:0,S:0,W:0,T:0};mods[$("#areg").value]=.12;
    setup.cands.push({id:"c"+Date.now(),name:n,role:"Your addition",home:$("#ahome").value,lane:$("#alane").value,poll:Math.max(.5,+$("#apoll").value||2),mods,on:true});save();renderSetup(app)};
  $("#start").onclick=()=>{if(!ok)return;newGame();window.scrollTo(0,0)};
  $("#reset").onclick=()=>{setup=freshSetup();save();renderSetup(app)};
}

function start(){
  const d=load();
  if(d){S=d.S||null;setup=d.setup||null}
  render();
}
start();
