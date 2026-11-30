// thelazy.site/survey/?id=<name> sends people to the questionnaire that
// survey.json lists under <name>, so several can run at once. The id is only a
// lookup key: the destination always comes from the file we edit, never the link.

const ID = /^[a-z0-9][a-z0-9_-]{0,39}$/;

/** The id in a link's query string, or null when it is missing or malformed. */
export function surveyId(search) {
  const id = new URLSearchParams(search).get('id');
  return id !== null && ID.test(id) ? id : null;
}

/** The https address listed for [id], or null when that survey isn't open. */
export function destination(data, id) {
  const surveys = data && data.surveys;
  // Own keys only, so an id like "constructor" finds nothing.
  if (!id || !surveys || typeof surveys !== 'object' || !Object.hasOwn(surveys, id)) return null;
  try {
    const u = new URL(surveys[id]);
    // Never loop back onto this site.
    if (u.protocol !== 'https:' || /(^|\.)thelazy\.site$/i.test(u.hostname)) return null;
    return u.href;
  } catch {
    return null;
  }
}

/** Reads survey.json afresh and redirects, or says that survey isn't open. */
export async function run(doc = document, fetchFn = fetch, replace = (u) => location.replace(u),
    search = typeof location === 'undefined' ? '' : location.search) {
  const status = doc.getElementById('status');
  let data = null;
  try {
    const response = await fetchFn('survey.json', { cache: 'no-cache' });
    if (response.ok) data = await response.json();
  } catch { /* treated as "not open" */ }
  const url = destination(data, surveyId(search));
  if (url) {
    status.textContent = 'Taking you to the questionnaire…';
    replace(url);
  } else {
    status.textContent = 'This questionnaire isn’t open right now. Thanks for checking in, and keep an eye out for the next one.';
  }
  return url;
}

if (typeof document !== 'undefined') run();
