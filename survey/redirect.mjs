// thelazy.site/survey/ sends people to the questionnaire named in survey.json.
// Only we edit that file, so the destination is never taken from the link.

/** The https address to send people to, or null when none is open. */
export function destination(data) {
  try {
    const u = new URL(data && data.url);
    // Never loop back onto this site.
    if (u.protocol !== 'https:' || /(^|\.)thelazy\.site$/i.test(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Reads survey.json afresh and redirects, or says nothing is open. */
export async function run(doc = document, fetchFn = fetch, replace = (u) => location.replace(u)) {
  const status = doc.getElementById('status');
  let data = null;
  try {
    const response = await fetchFn('survey.json', { cache: 'no-cache' });
    if (response.ok) data = await response.json();
  } catch { /* treated as "none open" */ }
  const url = destination(data);
  if (url) {
    status.textContent = 'Taking you to the questionnaire…';
    replace(url);
  } else {
    status.textContent = 'There is no questionnaire open right now. Thanks for checking in, and keep an eye out for the next one.';
  }
  return url;
}

if (typeof document !== 'undefined') run();
