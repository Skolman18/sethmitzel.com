/* =====================================================================
   College Football Reform Plan — content data.

   EDIT THIS FILE to change the plan. The page builds its pillar cards,
   open-question lists, comparison table, legislative status, FAQ and
   source list from the objects below — no other code needs to change.

   Status values used throughout:
     'confirmed'  — a decision in the plan
     'pending'    — a rule the plan still needs to settle
     'developing' — an area still being written
     'current'    — today's real rules (NCAA / CFP), for context
     'law'        — what the Protect College Sports Act says
   Never mark something 'confirmed' unless it is a final decision.
   ===================================================================== */
window.CFB = {

  updated: 'December 11, 2026',

  /* ------------------------------------------------ status labels */
  statusLabels: {
    confirmed: 'Plan decision',
    pending: 'Pending decision',
    developing: 'Under development',
    current: 'Current rule',
    law: 'Legislation'
  },

  /* ------------------------------------------------ reform pillars
     anchor = id of the section on the page that explains it. */
  pillars: [
    { n: 1, title: 'A Better Playoff', status: 'confirmed', anchor: 'playoff', icon: 'bracket',
      text: 'A 16-team FBS playoff: the four Power Four champions, the best Group of Six champion, and 11 at-large teams picked by an independent committee and seeded strictly by ranking.' },
    { n: 2, title: 'A Predictable Football Calendar', status: 'confirmed', anchor: 'calendar', icon: 'calendar',
      text: '12 regular-season games and a bye for every team, then one national calendar after the title game: player announcements, the coaching market, staff assembly, and a 30-day portal.' },
    { n: 3, title: 'Fair Transfer Rules', status: 'pending', anchor: 'transfers', icon: 'arrows',
      text: 'Every player gets one unrestricted transfer. What happens after that, and which exceptions apply, are still open questions.' },
    { n: 4, title: 'Coaching Stability', status: 'confirmed', anchor: 'coaching', icon: 'whistle',
      text: 'No program may talk to, pursue, or hire another school’s football staff until the national championship is over.' },
    { n: 5, title: 'Player Compensation and Protection', status: 'developing', anchor: 'players', icon: 'shield',
      text: 'NIL, revenue sharing, contracts and financial protections. The goals are set; the rules are still being written.' },
    { n: 6, title: 'Conference Freedom', status: 'confirmed', anchor: 'conferences', icon: 'nodes',
      text: 'Every conference plays a championship game. Conferences set their own size, and schools stay free to move.' },
    { n: 7, title: 'Bowl Game Preservation', status: 'pending', anchor: 'bowls', icon: 'trophy',
      text: 'Keep the major traditional bowls, use their sites to host playoff games, and keep the other bowls too. The exact list and selection rules are pending.' },
    { n: 8, title: 'Protecting Rivalries and Traditions', status: 'confirmed', anchor: 'rivalries', icon: 'flag',
      text: 'Rivalries are encouraged and protected as a principle, without a national rule forcing every school to schedule them.' },
    { n: 9, title: 'Independent Oversight and Accountability', status: 'developing', anchor: 'oversight', icon: 'scale',
      text: 'An independent national selection committee is part of the plan. Who enforces the rest of the rules, and how, is still being developed.' }
  ],

  /* ------------------------------------------------ problems
     Each problem is paired with the plan's answer. `src` = source ids. */
  problems: [
    { title: 'Coaches leaving in the middle of a run',
      problem: 'A head coach can accept another job while his current team is still playing for a championship. In 2025, Lane Kiffin took the LSU job while Ole Miss was preparing for the College Football Playoff.',
      src: ['wafb'],
      today: ['Team is still alive in the playoff', 'Coach takes a new job', 'Staff and recruits scatter mid-run'],
      plan: ['Season ends with the national championship', 'Coaching market opens two days later', 'Every school hires on the same clock'],
      solution: 'One national coaching window that opens only after the national championship, followed by a seven-day staff window and then the transfer portal.',
      anchor: 'coaching' },
    { title: 'A transfer calendar that keeps changing',
      problem: 'Football’s transfer rules have been rewritten almost every year since the portal started in 2018. The most recent single window ran January 2–16, while playoff teams were still playing.',
      src: ['abcportal', 'espnportal', 'cbsportal'],
      today: ['Portal opens while playoff teams are still playing', 'Players choose before staffs are set', 'Rules shift year to year'],
      plan: ['Staffs are hired first', 'Then a 30-day portal opens', 'Same order every year'],
      solution: 'Players transfer after coaching staffs are in place, so they know the coaches and system they are choosing.',
      anchor: 'calendar' },
    { title: 'Conference championships disappearing',
      problem: 'The College Football Playoff has approved a 24-team field starting in 2027–28, and reports say that format does away with Power Four conference championship weekend.',
      src: ['ncaa24', 'cbs24'],
      today: ['Title games on the way out at the top level', 'Conference crowns matter less'],
      plan: ['Every conference plays a title game', 'Power Four champions earn automatic bids'],
      solution: 'Every conference holds a championship game, and winning a Power Four title guarantees a playoff spot.',
      anchor: 'playoff' },
    { title: 'Uncertainty over player pay',
      problem: 'Schools can now pay players directly under the House settlement, but a national law setting the rules has not passed. The Protect College Sports Act cleared the Senate and then stalled in the House on December 10, 2026.',
      src: ['cbshouse', 'senaterep'],
      today: ['Rules set by a court settlement', 'Federal bill not passed'],
      plan: ['A fairer, transparent system for players', 'Details still being written'],
      solution: 'Building a fairer system for student-athletes is a pillar of the plan. Its specific rules are still under development.',
      anchor: 'players' },
    { title: 'Realignment and lost rivalries',
      problem: 'A wave of conference realignment in recent years redrew the map of college sports. When schools change conferences, schedules change with them, and traditional games can fall off.',
      src: ['sltrib'],
      today: ['Membership keeps shifting', 'Schedules reshuffle with it'],
      plan: ['Schools stay free to move', 'Rivalries encouraged and protected as a value', 'One stable national calendar for everyone'],
      solution: 'Keep conference freedom, but give the sport a stable national framework and make rivalry preservation an explicit goal.',
      anchor: 'rivalries' }
  ],

  /* ------------------------------------------------ open questions, by area */
  openQuestions: {
    playoff: [
      'What makes a Group of Six champion “eligible” for the automatic bid?',
      'Who appoints the independent selection committee, and what ranking method does it use?',
      'Which bowl sites host which playoff rounds after the first round?',
      'How are FBS independents treated? (Under the rules as written, an independent can only earn an at-large spot.)'
    ],
    season: [
      'Total game count: 12 regular-season games plus a conference championship plus up to four playoff rounds could mean as many as 17 games for an FBS team. Is that the intended ceiling?',
      'How do the 12-game and bye-week rules fit the FCS, Division II and Division III calendars, which have their own playoffs?',
      'Which weekend is conference championship weekend, and how many weeks separate it from the first playoff round?'
    ],
    calendar: [
      'Each division has its own calendar. Does the coaching market open after each division’s own national championship, or after the FBS championship for everyone?',
      'Exactly which football employees are covered? The rule covers coaches, graduate assistants, analysts, strength staff and other football employees; the outer edge still needs a definition.',
      'What happens if a school has not finished hiring when the seven-day staff window closes? Can it still hire during the portal?',
      'How is the no-contact rule enforced, and what is the penalty for breaking it?',
      'Player Announcement Day falls on the Tuesday after the title game. How does that line up with the NFL’s own early-entry deadline, which the plan does not control?'
    ],
    transfers: [
      'What happens after a player’s first unrestricted transfer?',
      'What exceptions should exist?',
      'Should a coaching departure create special transfer rights?',
      'Should serious misconduct or a discontinued program create an exception?',
      'How should graduate transfers be treated?',
      'How should medical situations be treated?'
    ],
    bowls: [
      'Which bowls are on the protected list?',
      'Which playoff rounds go to which bowl sites?',
      'How are teams selected for the non-playoff bowls?',
      'Can players who have declared for the NFL Draft still play in a bowl?'
    ],
    players: [
      'NIL agreement rules',
      'Direct revenue sharing from schools',
      'Compensation transparency',
      'Fair player contracts',
      'Financial protections for players',
      'Roster stability',
      'Recruiting and payment rules',
      'Oversight of financial arrangements'
    ],
    oversight: [
      'Who enforces the calendar, the no-contact rule and the transfer rule?',
      'What penalties apply to schools, coaches or third parties that break them?',
      'How does the plan relate to the NCAA? It does not yet say whether the NCAA’s role changes.'
    ]
  },

  /* ------------------------------------------------ legislative status
     Update this block when the bill moves. Keep `asOf` current. */
  status: {
    asOf: 'December 11, 2026',
    bill: 'Protect College Sports Act of 2026',
    number: 'S. 4668 (119th Congress)',
    stage: 'Passed the Senate — not law',
    steps: [
      { label: 'Introduced in the Senate', date: 'May 27, 2026', done: true },
      { label: 'Passed the Senate, 77–22', date: 'Sept. 28, 2026', done: true },
      { label: 'House rule to bring it to the floor failed, 205–220', date: 'Dec. 10, 2026', done: true, bad: true },
      { label: 'House Rules Committee scheduled to take it up again', date: 'Dec. 14, 2026', done: false },
      { label: 'House passage', date: '—', done: false },
      { label: 'Signed into law', date: '—', done: false }
    ],
    note: 'Passing one chamber does not make a bill law. Both the House and Senate must pass the same text and the President must sign it. A bill that has not finished before the 119th Congress ends would have to be introduced again in the next Congress.',
    links: [
      { label: 'Official record on Congress.gov', url: 'https://www.congress.gov/bill/119th-congress/senate-bill/4668' },
      { label: 'Senate-passed substitute text (Senate Commerce Committee)', url: 'https://www.commerce.senate.gov/wp-content/uploads/2026/09/PCSA-Text-091726.pdf' },
      { label: 'Section-by-section summary (Senate Commerce Committee)', url: 'https://www.commerce.senate.gov/wp-content/uploads/2026/11/Section-by-section-Protect-College-Sports-Act-short.pdf' }
    ],
    src: ['senaterep', 'husch', 'cbshouse', 'fos']
  },

  /* ------------------------------------------------ comparison table
     act  = what the Senate-passed bill says (only real provisions)
     plan = this proposal ('pending'/'developing' where not decided)
     diff = the key difference, stated plainly
     kind = 'both' | 'act' | 'plan' | 'open'  (used by the filter chips) */
  comparison: [
    { issue: 'Playoff structure', kind: 'plan',
      act: 'Does not set a playoff format. It gives limited antitrust protection to championship and tournament selection rules, and says the football season and postseason should end by January 8 where practicable (Secs. 118, 206).',
      plan: '16 FBS teams: four Power Four champions, the best eligible Group of Six champion, and 11 at-large teams chosen by an independent committee. Seeded strictly by ranking. First round at the higher seed.',
      planStatus: 'confirmed',
      diff: 'The plan sets a playoff; the Act does not. A 16-team bracket plus conference title games may be hard to finish by January 8 — a timing question to review.',
      src: ['secbysec', 'cozen'] },
    { issue: 'Conference championships', kind: 'plan',
      act: 'Does not establish a rule requiring conference championship games.',
      plan: 'Every conference holds a conference championship game.',
      planStatus: 'confirmed',
      diff: 'Only the plan requires title games.',
      src: ['secbysec'] },
    { issue: 'Coaching transitions', kind: 'both',
      act: 'FBS only. Someone working in a football program during a season may not perform head coaching duties for another school during that same season, including recruiting, roster management, NIL activity or game planning, until the later school’s season ends (Sec. 110).',
      plan: 'No program may talk to, pursue, interview, negotiate with or recruit another school’s football employees until after the national championship. Covers head coaches, coordinators, position coaches, GAs, analysts, strength staff and other football employees.',
      planStatus: 'confirmed',
      diff: 'The Act limits working for the new school during the season. The plan bans even talking to another school’s staff until the national championship is over, and reaches every level of staff.',
      src: ['husch', 'secbysec'] },
    { issue: 'Transfer rules', kind: 'both',
      act: 'One transfer without losing eligibility. A second transfer costs a year of eligibility, with exceptions for a discontinued sport, a head coach leaving, graduate study, and sexual assault or harassment (Sec. 112).',
      plan: 'One unrestricted transfer. What happens after the first transfer, and any exceptions, are pending.',
      planStatus: 'pending',
      diff: 'Both start from one free transfer. The Act also sets the second-transfer penalty and exceptions; the plan has not decided those.',
      src: ['husch', 'cozen'] },
    { issue: 'Annual football calendar', kind: 'both',
      act: 'Says the season and postseason should end by January 8 where practicable and protects the Army–Navy broadcast window (Sec. 206). Lets associations enforce transfer windows (Sec. 117) but does not set the dates.',
      plan: 'Title game Monday → Player Announcement Day Tuesday → coaching market opens Wednesday → seven-day staff window → 30-day transfer portal.',
      planStatus: 'confirmed',
      diff: 'The plan sets a full post-season sequence. The Act sets an end-date target and leaves windows to the governing bodies.',
      src: ['secbysec'] },
    { issue: 'Recruiting and tampering', kind: 'both',
      act: 'Lets associations enforce rules against improper recruiting, transfer tampering and inducements outside set windows or without the athlete’s consent, with antitrust protection (Secs. 117, 118).',
      plan: 'During the seven-day staff window, schools may keep and negotiate with their own players but may not recruit players from other schools.',
      planStatus: 'confirmed',
      diff: 'The Act protects anti-tampering rules in general; the plan writes a specific no-recruiting window into the calendar.',
      src: ['secbysec'] },
    { issue: 'Eligibility', kind: 'act',
      act: 'Five calendar years to compete, starting from the earliest of age 19, high-school graduation or first full-time enrollment, with pauses for pregnancy, religious missions and military service. Limits on former professional athletes (Sec. 113).',
      plan: 'The plan does not currently address the length of eligibility.',
      planStatus: 'pending',
      diff: 'Only the Act sets an eligibility clock.',
      src: ['husch', 'secbysec'] },
    { issue: 'NIL rights and agreements', kind: 'act',
      act: 'Puts athletes’ right to earn NIL pay into federal law, requires disclosure of larger deals, sets a 5% cap on agent fees on endorsement deals, creates an agent registry, and overrides conflicting state NIL laws (Secs. 101–104, 121).',
      plan: 'Under development. The plan will address NIL agreements but has not set rules.',
      planStatus: 'developing',
      diff: 'The Act has detailed NIL rules; the plan’s are not written yet.',
      src: ['secbysec', 'cozen'] },
    { issue: 'Athlete compensation', kind: 'act',
      act: 'Writes the House settlement’s revenue-share cap into law (about $21.6 million per school in 2026–27), allows up to $22.5 million more a year to retain current players, and bans arrangements that dodge the cap (Secs. 114, 115).',
      plan: 'Under development. No caps, percentages or limits have been set.',
      planStatus: 'developing',
      diff: 'The Act sets dollar figures; the plan deliberately has not.',
      src: ['cozen', 'cbshouse'] },
    { issue: 'Player protections', kind: 'act',
      act: 'Scholarships cannot be cut for performance, injury or roster reasons; Division I schools cover sports-injury costs for five years after a player’s career; a medical fund of at least $60 million; health and safety standards; an athlete ombudsman (Secs. 105–108).',
      plan: 'Under development, as part of “Building a Fairer System for Student-Athletes.”',
      planStatus: 'developing',
      diff: 'The Act lists specific protections; the plan has goals but no specific rules yet.',
      src: ['secbysec'] },
    { issue: 'Governance and enforcement', kind: 'both',
      act: 'Associations and conferences enforce the rules with limited antitrust protection; athletes get a right to sue for certain violations; at least one-third of key governing seats go to current or recent athletes; a congressional commission studies the future of college sports (Secs. 111, 116, 118, 119).',
      plan: 'An independent national selection committee picks at-large playoff teams. Broader oversight and enforcement are under development.',
      planStatus: 'developing',
      diff: 'The Act builds an enforcement framework around existing associations. The plan’s enforcement model is not decided.',
      src: ['secbysec'] },
    { issue: 'Conference realignment', kind: 'both',
      act: 'Limits mergers and acquisitions by large-revenue, football-driven conferences, including a 20-member ceiling when acquiring certain schools (Sec. 205).',
      plan: 'No national conference-size limits. Conferences set their own membership, and schools are free to leave and move.',
      planStatus: 'confirmed',
      diff: 'A real disagreement: the Act restricts some conference moves; the plan leaves membership to schools and conferences.',
      src: ['secbysec', 'cozen'] },
    { issue: 'Bowl games', kind: 'plan',
      act: 'Does not establish a rule about bowl games.',
      plan: 'Preserve major traditional bowls, use their sites as playoff hosts, and preserve other bowls. The protected list and selection rules are pending.',
      planStatus: 'pending',
      diff: 'Only the plan addresses bowls.',
      src: [] },
    { issue: 'Traditional rivalries', kind: 'both',
      act: 'Requires a pooled national media-rights entity, if schools choose to form one, to preserve conference rivalries and certain non-conference rivalries (Sec. 203).',
      plan: 'Rivalries are encouraged and preserved as a principle, but not nationally mandated.',
      planStatus: 'confirmed',
      diff: 'The Act ties rivalry protection to an optional media deal; the plan makes it a stated value without a mandate.',
      src: ['secbysec'] },
    { issue: 'Employment status', kind: 'act',
      act: 'Takes no position on whether athletes are employees (Sec. 122).',
      plan: 'Not addressed.',
      planStatus: 'pending',
      diff: 'Neither sets employee status.',
      src: ['secbysec', 'cozen'] },
    { issue: 'Media rights', kind: 'act',
      act: 'Allows schools to pool and sell media rights through one national entity if 75% of FBS schools agree, and requires a free local broadcast option for football and basketball (Secs. 202–204).',
      plan: 'Not addressed.',
      planStatus: 'pending',
      diff: 'Only the Act deals with TV rights.',
      src: ['secbysec'] }
  ],

  /* ------------------------------------------------ FAQ */
  faq: [
    { q: 'What is the College Football Reform Plan?',
      a: 'An independent proposal for how college football should be structured: a 16-team FBS playoff, a predictable national calendar, coaching and transfer windows that come after the season, conference championships, preserved bowls, and a commitment to rivalries and tradition. It covers FBS, FCS, Division II, Division III and other college football programs. It is a football proposal, not a plan for every college sport.' },
    { q: 'Is this proposal already law?',
      a: 'No. It is a proposal. Nothing on this site is a current NCAA, conference or government rule.' },
    { q: 'Does this proposal replace the NCAA?',
      a: 'The plan has not decided that. It calls for independent oversight and an independent playoff selection committee, but it does not yet say whether the NCAA’s role changes. That is marked as an open question.' },
    { q: 'Why 16 playoff teams?',
      a: 'Sixteen is big enough to give every conference champion that matters a real path and every strong team a fair shot, while keeping the regular season meaningful. Four first-round games at the higher seed’s home stadium bring playoff football to campus.' },
    { q: 'Why are there only five automatic playoff bids?',
      a: 'The four Power Four champions earn automatic bids, and the best eligible Group of Six champion earns one. The other 11 spots are at-large so the committee can take the best remaining teams from anywhere. If an automatic qualifier would have made the field as an at-large anyway, that at-large spot goes to the next-best eligible team, so automatic bids never shrink the field.' },
    { q: 'What is the Group of Six?',
      a: 'The common name for the FBS conferences outside the Power Four (the ACC, Big Ten, Big 12 and SEC). Under the plan, the highest-ranked eligible champion from those conferences gets one automatic bid. Other Group of Six teams can still earn at-large spots.' },
    { q: 'Do undefeated teams get in automatically?',
      a: 'No. An undefeated team qualifies the same way as everyone else: by winning a qualifying conference title or earning an at-large selection.' },
    { q: 'How would the transfer calendar work?',
      a: 'The national championship is played on Monday. Tuesday is Player Announcement Day. Wednesday the coaching market opens and schools get seven days to hire coaches and build staffs. Then the transfer portal opens for exactly 30 consecutive days — not 14.' },
    { q: 'Why should coaching changes wait until after the national championship?',
      a: 'Teams should not lose their coaches in the middle of a championship run, and players deserve to know which staff and system they are joining before they transfer. Putting every school on the same clock is fairer to everyone.' },
    { q: 'How many times could a player transfer?',
      a: 'Every player gets one unrestricted transfer. What happens after that, and which exceptions apply, have not been decided yet.' },
    { q: 'Does the proposal cover FCS and Division II?',
      a: 'Yes. It covers FBS, FCS, Division II, Division III and other college football programs. Each division keeps its own calendar, but all of them follow the same reform principles. Some details for the other divisions are still open.' },
    { q: 'Why preserve traditional bowl games?',
      a: 'Bowls are part of college football’s history, its regional identity and its postseason culture. The plan keeps the major traditional bowls, uses their sites for playoff games, and keeps the other bowls too. Which bowls are protected, and how teams are picked, are still pending.' },
    { q: 'Why should rivalries matter?',
      a: 'Because for a lot of fans, the rivalry game is the season. The plan encourages schools and conferences to keep traditional rivalries, while leaving scheduling to them.' },
    { q: 'How does this compare with the Protect College Sports Act?',
      a: 'They overlap on a few things, like one free transfer and limits on coaching moves, but they are different proposals. The Act focuses on athlete pay, NIL, eligibility, agents, health protections and antitrust; this plan focuses on the structure of football itself — the playoff, the calendar and tradition. See the side-by-side comparison.' },
    { q: 'What happens if the Power Four creates its own league?',
      a: 'Then the playoff, automatic bids, conference championships, scheduling, governance and financial rules should all be revisited. The plan is meant to be a stable foundation, not a structure frozen forever.' },
    { q: 'How can I support the proposal?',
      a: 'Sign the petition at the bottom of this page. Your name, email and ZIP code are kept private and never shown publicly.' }
  ],

  /* ------------------------------------------------ sources */
  sources: {
    senaterep: { title: 'Senate Overwhelmingly Passes Protect College Sports Act', org: 'U.S. Senate Commerce Committee', url: 'https://www.commerce.senate.gov/press/rep/release/senate-overwhelmingly-passes-protect-college-sports-act/', type: 'Official' },
    secbysec: { title: 'Section-by-Section Summary, Protect College Sports Act of 2026', org: 'U.S. Senate Commerce Committee', url: 'https://www.commerce.senate.gov/wp-content/uploads/2026/11/Section-by-section-Protect-College-Sports-Act-short.pdf', type: 'Official' },
    billtext: { title: 'S. 4668 substitute amendment text', org: 'U.S. Senate Commerce Committee', url: 'https://www.commerce.senate.gov/wp-content/uploads/2026/09/PCSA-Text-091726.pdf', type: 'Official' },
    congress: { title: 'S. 4668 — Protect College Sports Act of 2026', org: 'Congress.gov', url: 'https://www.congress.gov/bill/119th-congress/senate-bill/4668', type: 'Official' },
    cozen: { title: 'Protect College Sports Act of 2026 (S. 4668): The Bill Passed the Senate. So, What Comes Next?', org: 'Cozen O’Connor', url: 'https://www.cozen.com/news-resources/publications/2026/protect-college-sports-act-of-2026-s-4668-the-bill-passed-the-senate-so-what-comes-next-', type: 'Legal analysis' },
    husch: { title: 'Executive Summary: Protect College Sports Act of 2026', org: 'Husch Blackwell', url: 'https://www.huschblackwell.com/newsandinsights/executive-summary-protect-college-sports-act-of-2026', type: 'Legal analysis' },
    cbshouse: { title: 'House fails to advance sweeping overhaul of college sports', org: 'CBS News', url: 'https://www.cbsnews.com/news/protect-college-sports-act-house-trump-ncaa-nil/', type: 'Reporting' },
    fos: { title: 'Protect College Sports Act Fails in House Ahead of New Congress', org: 'Front Office Sports', url: 'https://frontofficesports.com/article/protect-college-sports-act-fails-in-house-congress-start-over/', type: 'Reporting' },
    wafb: { title: 'New Senate bill targets coach poaching after Lane Kiffin’s LSU jump', org: 'WAFB / Associated Press', url: 'https://www.wafb.com/2026/05/27/new-senate-bill-targets-coach-poaching-after-lane-kiffins-lsu-jump/', type: 'Reporting' },
    espnportal: { title: 'NCAA adopts Jan. 2–16 transfer portal window for FBS, FCS', org: 'ESPN', url: 'https://www.espn.com/college-football/story/_/id/46524004/ncaa-adopts-jan-2-16-transfer-portal-window-fbs-fcs-26', type: 'Reporting' },
    abcportal: { title: 'Why did college football move its transfer portal? An FAQ', org: 'ESPN via ABC7', url: 'https://abc7.com/post/did-college-football-move-transfer-portal-faq/17977693/', type: 'Reporting' },
    cbsportal: { title: 'NCAA Oversight Committee votes in favor of single transfer portal window in January', org: 'CBS Sports', url: 'https://www.cbssports.com/college-football/news/ncaa-oversight-committee-votes-in-favor-of-single-transfer-portal-window-in-january', type: 'Reporting' },
    ncaa24: { title: 'Everything to know about the 24-team College Football Playoff bracket', org: 'NCAA.com', url: 'https://www.ncaa.com/news/football/article/2026-11-11/everything-know-about-24-team-college-football-playoff-bracket', type: 'Official' },
    cbs24: { title: 'How CFP expansion will work', org: 'CBS Sports', url: 'https://www.cbssports.com/college-football/news/how-cfp-expansion-will-work-2026-27/', type: 'Reporting' },
    nbc12: { title: 'How the College Football Playoff works in the 2026–27 season', org: 'NBC Sports', url: 'https://www.nbcsportsboston.com/ncaa/ncaaf/cfp-format-rankings-schedule-2026-27/811146/', type: 'Reporting' },
    sltrib: { title: 'What’s in the Protect College Sports Act', org: 'The Salt Lake Tribune', url: 'https://sltrib.com/sports/2026/09/29/whats-protect-college-sports-act', type: 'Reporting' }
  }
};
