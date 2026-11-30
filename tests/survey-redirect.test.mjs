import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destination, run, surveyId } from '../survey/redirect.mjs';

const data = { surveys: { 'mood-dec': 'https://forms.gle/abc123', pains: 'https://tally.so/r/xyz' } };

test('the id comes from the query string and must look like a name', () => {
  assert.equal(surveyId('?id=mood-dec'), 'mood-dec');
  assert.equal(surveyId('?src=app&id=pains'), 'pains');
  for (const bad of ['', '?id=', '?id=Has Spaces', '?id=../x', '?id=' + 'a'.repeat(41), '?other=1']) {
    assert.equal(surveyId(bad), null, bad);
  }
});

test('each id maps to its own questionnaire, and only https addresses outside this site', () => {
  assert.equal(destination(data, 'mood-dec'), 'https://forms.gle/abc123');
  assert.equal(destination(data, 'pains'), 'https://tally.so/r/xyz');
  assert.equal(destination(data, 'closed'), null);
  assert.equal(destination(data, null), null);
  for (const bad of ['', 'http://forms.gle/abc', 'javascript:alert(1)', 'not a url',
      'https://thelazy.site/survey/', 'https://www.thelazy.site/x', null]) {
    assert.equal(destination({ surveys: { a: bad } }, 'a'), null, String(bad));
  }
  assert.equal(destination(null, 'a'), null);
  assert.equal(destination({}, 'a'), null);
  assert.equal(destination({ surveys: 'x' }, 'a'), null);
});

test('an id cannot reach inherited properties', () => {
  for (const id of ['constructor', 'tostring', 'hasownproperty']) {
    assert.equal(destination({ surveys: {} }, id), null);
  }
  assert.equal(destination({ surveys: { constructor: 'https://forms.gle/x' } }, 'constructor'), 'https://forms.gle/x');
});

function page() {
  const status = { textContent: '' };
  return { status, doc: { getElementById: () => status } };
}
const ok = (body) => async () => ({ ok: true, json: async () => body });

test('redirects to the questionnaire named in the link, read fresh', async () => {
  const { doc, status } = page();
  let seen, options;
  const to = [];
  const url = await run(doc, async (u, o) => { seen = u; options = o; return { ok: true, json: async () => data }; },
    (u) => to.push(u), '?id=pains');
  assert.equal(url, 'https://tally.so/r/xyz');
  assert.deepEqual(to, ['https://tally.so/r/xyz']);
  assert.equal(seen, 'survey.json');
  assert.equal(options.cache, 'no-cache');
  assert.match(status.textContent, /Taking you/);
});

test('a missing, unknown or closed id, or a failed read, says it is not open and goes nowhere', async () => {
  for (const [fetchFn, search] of [
    [ok(data), ''],
    [ok(data), '?id=nope'],
    [ok({ surveys: {} }), '?id=mood-dec'],
    [async () => ({ ok: false }), '?id=mood-dec'],
    [async () => { throw new Error('offline'); }, '?id=mood-dec'],
  ]) {
    const { doc, status } = page();
    const to = [];
    assert.equal(await run(doc, fetchFn, (u) => to.push(u), search), null);
    assert.deepEqual(to, []);
    assert.match(status.textContent, /isn.t open/);
  }
});
