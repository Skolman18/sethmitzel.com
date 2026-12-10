// Source integrity helpers. The database is the authority for stored citations (citation_status is computed
// by triggers in sql/book-club-migrations/0007); these functions apply the same rules in the browser to AI
// output before it is shown or saved, and to text that is never stored (tutor replies).

// "p. 32", "pp. 32–38", "32, 35" → [32, 33, …]. Malformed or huge ranges → [].
export function refPages(ref) {
  const out = [];
  if (ref == null || !String(ref).trim()) return out;
  const re = /(\d{1,5})(?:\s*[-–—]\s*(\d{1,5}))?/g;
  let m;
  while ((m = re.exec(String(ref)))) {
    const a = +m[1], b = m[2] ? +m[2] : a;
    if (b < a || b - a > 60) return [];
    for (let i = a; i <= b; i++) out.push(i);
  }
  return out;
}

// Verified page numbers from page rows ({page_number, verified, body|chars}).
export function verifiedPages(pages) {
  return new Set((pages || []).filter(p => p && p.verified && p.page_number != null && ((p.body && p.body.length) || p.chars > 0)).map(p => +p.page_number));
}
export function scannedPages(pages) {
  return new Set((pages || []).filter(p => p && p.page_number != null).map(p => +p.page_number));
}

// Status of a page reference against a set of verified page numbers.
export function refStatus(ref, verified) {
  if (ref == null || !String(ref).trim()) return 'none';
  const ps = refPages(ref);
  if (!ps.length) return 'unverified';
  return ps.every(n => verified.has(n)) ? 'verified' : 'unverified';
}

// Keep a reference only if every page it names was actually supplied to the AI; otherwise blank it.
export function keepRefIfScanned(ref, scanned) {
  const ps = refPages(ref);
  return ps.length && ps.every(n => scanned.has(n)) ? String(ref).trim().slice(0, 40) : '';
}

// Same normalisation as bc._norm in SQL.
export const norm = s => String(s ?? '').toLowerCase()
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
  .replace(/(\w)-\s+(\w)/g, '$1$2').replace(/\s+/g, ' ').trim();

// A quotation is verified only if its words appear on one of the pages it cites.
export function verifyQuote(quote, ref, pages) {
  const q = norm(quote);
  if (q.length < 8) return false;
  const ps = new Set(refPages(ref));
  return (pages || []).some(p => p.verified && ps.has(+p.page_number) && norm(p.body).includes(q));
}

// Find page citations in free text (tutor replies) and mark each verified/unverified.
export function annotateCitations(text, verified) {
  const parts = [];
  const re = /\((?:pp?\.|page|pages)\s*(\d{1,5}(?:\s*[-–—]\s*\d{1,5})?)\)/gi;
  let last = 0, m;
  const s = String(text ?? '');
  while ((m = re.exec(s))) {
    if (m.index > last) parts.push({ text: s.slice(last, m.index) });
    parts.push({ cite: m[0], ref: m[1], status: refStatus(m[1], verified) });
    last = m.index + m[0].length;
  }
  if (last < s.length) parts.push({ text: s.slice(last) });
  return parts;
}

// Only http(s) URLs are ever turned into links.
export function safeUrl(u) {
  try { const x = new URL(String(u)); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; }
}

// Research sources: "verified" only if the URL came back from the web-search tool's actual citations.
export function checkSources(sources, citedUrls = []) {
  const cited = new Set((citedUrls || []).map(c => safeUrl(c.url || c)).filter(Boolean).map(u => u.replace(/\/$/, '')));
  return (sources || []).map(s => {
    const url = safeUrl(s?.url);
    return { title: String(s?.title || url || 'Source').slice(0, 300), publisher: s?.publisher ? String(s.publisher).slice(0, 200) : '', date: s?.date ? String(s.date).slice(0, 40) : '',
      url, status: url && cited.has(url.replace(/\/$/, '')) ? 'verified' : url ? 'unverified' : 'none' };
  }).filter(s => s.url);
}

export const CITE_LABEL = {
  verified: 'Verified against your scanned page',
  unverified: 'Page not verified — not in your confirmed scans',
  outside: 'Outside the book',
  none: 'No source',
};
