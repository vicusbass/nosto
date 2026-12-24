import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addTrailingSlashRedirects } from '../../integrations/trailing-slash.mjs';

const PAGES = ['', '404', 'multumim/', 'contact/', 'apartamente/', 'apartamente/ap5-b/'];
const base = { version: 3, routes: [{ handle: 'filesystem' }, { src: '^/.*$', status: 404 }] };

const redirect = (path) => {
  const [route] = addTrailingSlashRedirects(base, PAGES).routes;
  const match = path.match(new RegExp(route.src));
  return match && route.headers.Location.replace('$1', match[1]);
};

test('pages without the slash redirect to the canonical form', () => {
  assert.equal(redirect('/contact'), '/contact/');
  assert.equal(redirect('/apartamente'), '/apartamente/');
  assert.equal(redirect('/apartamente/ap5-b'), '/apartamente/ap5-b/');
});

test('canonical URLs, the Ads conversion page, the API and unknown paths are left alone', () => {
  for (const path of ['/', '/contact/', '/multumim', '/api/send-email', '/404', '/x', '/llms.txt'])
    assert.equal(redirect(path), null, path);
});

test('the redirect runs before the filesystem step and the input is not changed', () => {
  const { routes } = addTrailingSlashRedirects(base, PAGES);
  assert.equal(routes[0].status, 308);
  assert.equal(routes[1].handle, 'filesystem');
  assert.equal(base.routes.length, 2);
});

test('throws when the adapter output is not what it expects', () => {
  assert.throws(() => addTrailingSlashRedirects({ routes: [] }, PAGES), /filesystem/);
  assert.throws(() => addTrailingSlashRedirects(base, ['']), /no pages/);
});
