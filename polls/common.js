/* Shared setup for the polls pages (voter page and manager page).
   The publishable key is meant to be public: what anyone can read or write
   is decided by the database's row level security, not by hiding this key. */
(function () {
  const SUPABASE_URL = 'https://yrkwfjhmlueelbqxveqo.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f';

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sm-polls-auth' }
  });

  const STATES = [
    ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'], ['CO', 'Colorado'],
    ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'], ['FL', 'Florida'], ['GA', 'Georgia'],
    ['HI', 'Hawaii'], ['ID', 'Idaho'], ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'],
    ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'],
    ['MI', 'Michigan'], ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'], ['MT', 'Montana'],
    ['NE', 'Nebraska'], ['NV', 'Nevada'], ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'],
    ['NY', 'New York'], ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'],
    ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'],
    ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'],
    ['WV', 'West Virginia'], ['WI', 'Wisconsin'], ['WY', 'Wyoming'], ['non_us', 'I live outside the U.S.']
  ];

  // The intro questions every voter answers once, before seeing any polls.
  // Keys and values must match the CHECK constraints in the database.
  // `when` = only asked if it returns true; `select` = shown as a dropdown.
  const PROFILE = [
    { key: 'gender', label: 'Gender', question: 'What is your gender?', options: [
      ['male', 'Male'], ['female', 'Female'], ['other', 'Another gender'], ['no_answer', 'Prefer not to say']] },
    { key: 'age_group', label: 'Age group', question: 'What is your age group?', options: [
      ['under_18', 'Under 18'], ['18_24', '18 to 24'], ['25_34', '25 to 34'], ['35_44', '35 to 44'],
      ['45_54', '45 to 54'], ['55_64', '55 to 64'], ['65_plus', '65 or older']] },
    { key: 'voted_2024', label: 'Voted in 2024', question: 'Did you vote in the 2024 election?', options: [
      ['yes', 'Yes, I voted'], ['no', 'No, I did not vote'], ['not_eligible', 'I was not eligible to vote']] },
    { key: 'vote_2024_choice', label: '2024 vote', question: 'Who did you vote for for president in 2024?',
      when: p => p.voted_2024 === 'yes', options: [
      ['trump', 'Donald Trump'], ['harris', 'Kamala Harris'], ['other', 'Someone else'], ['no_answer', 'Prefer not to say']] },
    { key: 'voted_2026', label: 'Voted in 2026', question: 'Did you vote in the 2026 election?', options: [
      ['yes', 'Yes, I voted'], ['no', 'No, I did not vote'], ['not_eligible', 'I was not eligible to vote']] },
    { key: 'education', label: 'Education', question: 'What is the highest level of education you have completed?', options: [
      ['less_than_hs', 'Less than high school'], ['hs', 'High school diploma or GED'],
      ['some_college', 'Some college, no degree'], ['associate', "Associate's degree"],
      ['bachelor', "Bachelor's degree"], ['graduate', 'Graduate or professional degree']] },
    { key: 'party', label: 'Party', question: 'Generally speaking, do you think of yourself as a…', options: [
      ['republican', 'Republican'], ['democrat', 'Democrat'], ['independent', 'Independent'],
      ['other', 'Another party'], ['none', 'None of these / not sure']] },
    { key: 'state', label: 'State', question: 'What state do you live in?', select: true, options: STATES }
  ];

  const REGION_OF = {};
  [['northeast', 'CT ME MA NH RI VT NJ NY PA'], ['midwest', 'IL IN MI OH WI IA KS MN MO NE ND SD'],
   ['south', 'DE DC FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX'], ['west', 'AZ CO ID MT NV NM UT WY AK CA HI OR WA']]
    .forEach(([r, s]) => s.split(' ').forEach(st => { REGION_OF[st] = r; }));
  REGION_OF.non_us = 'non_us';

  // Ways to split results (manager page): every intro question plus region,
  // which comes from the state. `get` reads the value off a response.
  const DIMENSIONS = PROFILE.map(p => ({ ...p, get: r => r[p.key] })).concat([{
    key: 'region', label: 'Region', derived: true,
    options: [['northeast', 'Northeast'], ['midwest', 'Midwest'], ['south', 'South'], ['west', 'West'], ['non_us', 'Outside U.S.']],
    get: r => r.state ? REGION_OF[r.state] : undefined
  }]);

  // Short labels for tables, exports and graphics
  const SHORT = {
    voted_2024: { yes: 'Voted', no: 'Did not vote', not_eligible: 'Not eligible' },
    voted_2026: { yes: 'Voted', no: 'Did not vote', not_eligible: 'Not eligible' },
    vote_2024_choice: { trump: 'Trump voters', harris: 'Harris voters', other: 'Other candidate', no_answer: 'Did not say' },
    education: { less_than_hs: 'Less than HS', hs: 'High school', some_college: 'Some college',
      associate: 'Associate', bachelor: "Bachelor's", graduate: 'Graduate' },
    party: { other: 'Other party', none: 'No party' },
    state: { non_us: 'Outside U.S.' }
  };

  function optionLabel(key, value, short) {
    if (short && SHORT[key] && SHORT[key][value]) return SHORT[key][value];
    const p = DIMENSIONS.find(x => x.key === key);
    const o = p && p.options.find(x => x[0] === value);
    return o ? o[1] : value;
  }

  // Which intro questions apply to this person, given what they've answered so far
  function profileSteps(p) { return PROFILE.filter(q => !q.when || q.when(p || {})); }
  function profileComplete(p) {
    return !!p && profileSteps(p).every(q => q.options.some(o => o[0] === p[q.key]));
  }

  // Choices that stay at the bottom when a question's choices are shuffled
  const PIN_RE = /^(undecided|not sure|unsure|other|none|no opinion|don'?t know|do not know|someone else|prefer not|no answer|neither|all of the above)/i;

  const ERRORS = {
    already_voted: 'You have already answered this poll. Each person can answer a poll once.',
    poll_closed: 'This poll is closed and is no longer taking answers.',
    missing_write_in: 'Please type your answer in the "write in" box.',
    missing_answer: 'Please answer every question before you submit.',
    bad_profile: 'Something is wrong with your intro answers. Please reload the page and try again.',
    network_limit: 'This poll has already been answered the most times allowed from your internet connection.',
    rate_limited: 'Too many answers have come from your internet connection in the last hour. Please try again later.',
    bot_check: 'We could not confirm this answer came from a person. Please wait a few seconds and submit again.',
    bad_request: 'Something went wrong. Please reload the page and try again.'
  };
  function errorText(err) {
    const msg = (err && (err.message || err.error_description)) || '';
    for (const k in ERRORS) if (msg.includes(k)) return ERRORS[k];
    if (/fetch|network/i.test(msg)) return 'Could not reach the server. Check your connection and try again.';
    return msg || 'Something went wrong. Please try again.';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function newId() {
    return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
  }

  // A poll is open if its status is Open and its close date (if any) hasn't passed
  function isOpen(p) { return p.status === 'open' && (!p.closes_at || new Date(p.closes_at) > new Date()); }

  // Option label, with scale end labels: "1 (Strongly disagree)"
  function choiceLabel(q, o) {
    if (q.type === 'scale') {
      const ends = { '1': q.low, '5': q.high };
      return ends[o.id] ? `${o.label} (${ends[o.id]})` : o.label;
    }
    return o.label;
  }

  window.Polls = { client, PROFILE, DIMENSIONS, STATES, REGION_OF, optionLabel, profileSteps, profileComplete,
    PIN_RE, errorText, esc, newId, isOpen, choiceLabel };
})();
