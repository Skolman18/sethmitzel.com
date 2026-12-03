/* Shared setup for the polls pages (voter page and manager page).
   The publishable key is meant to be public: what anyone can read or write
   is decided by the database's row level security, not by hiding this key. */
(function () {
  const SUPABASE_URL = 'https://yrkwfjhmlueelbqxveqo.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_Jx1K4mdzIDw4Wn8odLGXLw_caAsZb3f';

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sm-polls-auth' }
  });

  // The five questions every voter answers once, before seeing any polls.
  // The keys and values must match the CHECK constraints in the database.
  const PROFILE = [
    { key: 'gender', label: 'Gender', question: 'What is your gender?', options: [
      ['male', 'Male'], ['female', 'Female'], ['other', 'Another gender'], ['no_answer', 'Prefer not to say']] },
    { key: 'age_group', label: 'Age group', question: 'What is your age group?', options: [
      ['under_18', 'Under 18'], ['18_24', '18 to 24'], ['25_34', '25 to 34'], ['35_44', '35 to 44'],
      ['45_54', '45 to 54'], ['55_64', '55 to 64'], ['65_plus', '65 or older']] },
    { key: 'voted_2024', label: 'Voted in 2024', question: 'Did you vote in the 2024 election?', options: [
      ['yes', 'Yes, I voted'], ['no', 'No, I did not vote'], ['not_eligible', 'I was not eligible to vote']] },
    { key: 'voted_2026', label: 'Voted in 2026', question: 'Did you vote in the 2026 election?', options: [
      ['yes', 'Yes, I voted'], ['no', 'No, I did not vote'], ['not_eligible', 'I was not eligible to vote']] },
    { key: 'education', label: 'Education', question: 'What is the highest level of education you have completed?', options: [
      ['less_than_hs', 'Less than high school'], ['hs', 'High school diploma or GED'],
      ['some_college', 'Some college, no degree'], ['associate', "Associate's degree"],
      ['bachelor', "Bachelor's degree"], ['graduate', 'Graduate or professional degree']] }
  ];

  // Short labels for tables, exports and graphics
  const SHORT = {
    voted_2024: { yes: 'Voted', no: 'Did not vote', not_eligible: 'Not eligible' },
    voted_2026: { yes: 'Voted', no: 'Did not vote', not_eligible: 'Not eligible' },
    education: { less_than_hs: 'Less than HS', hs: 'High school', some_college: 'Some college',
      associate: 'Associate', bachelor: "Bachelor's", graduate: 'Graduate' }
  };

  function optionLabel(key, value, short) {
    if (short && SHORT[key] && SHORT[key][value]) return SHORT[key][value];
    const p = PROFILE.find(x => x.key === key);
    const o = p && p.options.find(x => x[0] === value);
    return o ? o[1] : value;
  }

  const ERRORS = {
    already_voted: 'You have already answered this poll. Each person can answer a poll once.',
    poll_closed: 'This poll is closed and is no longer taking answers.',
    missing_answer: 'Please answer every question before you submit.',
    bad_profile: 'Something is wrong with your intro answers. Please reload the page and try again.',
    network_limit: 'This poll has already been answered the most times allowed from your internet connection.',
    rate_limited: 'Too many answers have come from your internet connection in the last hour. Please try again later.',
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

  window.Polls = { client, PROFILE, optionLabel, errorText, esc, newId };
})();
