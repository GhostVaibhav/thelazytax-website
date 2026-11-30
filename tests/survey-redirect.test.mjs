import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destination, run } from '../survey/redirect.mjs';

test('only an https address outside this site is a destination', () => {
  assert.equal(destination({ url: 'https://forms.gle/abc123' }), 'https://forms.gle/abc123');
  for (const bad of ['', 'http://forms.gle/abc', 'javascript:alert(1)', 'not a url',
      'https://thelazy.site/survey/', 'https://www.thelazy.site/x', undefined, null]) {
    assert.equal(destination({ url: bad }), null, String(bad));
  }
  assert.equal(destination(null), null);
  assert.equal(destination({}), null);
});

function page() {
  const status = { textContent: '' };
  return { status, doc: { getElementById: () => status } };
}

test('redirects to the configured questionnaire, read fresh', async () => {
  const { doc, status } = page();
  let seen, options;
  const to = [];
  const url = await run(doc, async (u, o) => {
    seen = u; options = o;
    return { ok: true, json: async () => ({ url: 'https://forms.gle/abc123' }) };
  }, (u) => to.push(u));
  assert.equal(url, 'https://forms.gle/abc123');
  assert.deepEqual(to, ['https://forms.gle/abc123']);
  assert.equal(seen, 'survey.json');
  assert.equal(options.cache, 'no-cache');
  assert.match(status.textContent, /Taking you/);
});

test('with nothing configured, or a failed read, it says none is open and goes nowhere', async () => {
  for (const fetchFn of [
    async () => ({ ok: true, json: async () => ({ url: '' }) }),
    async () => ({ ok: false }),
    async () => { throw new Error('offline'); },
  ]) {
    const { doc, status } = page();
    const to = [];
    assert.equal(await run(doc, fetchFn, (u) => to.push(u)), null);
    assert.deepEqual(to, []);
    assert.match(status.textContent, /no questionnaire open/);
  }
});
