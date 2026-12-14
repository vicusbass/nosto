// Spam checks and email rendering for the contact form endpoint.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ELAPSED_FIELD,
  HONEYPOT_FIELD,
  blockedMessage,
  checkSubmission,
  emailHtml,
  emailSubject,
} from '../../src/utils/contactForm.ts';

const real = {
  prenume: 'Vasile',
  nume: 'Pop',
  telefon: '0723 617 123',
  email: 'vasile@example.com',
  mesaj: 'Doar verific ca merge',
  intereseaza: ['2 Camere', '2.5 Camere'],
  modalitate: 'Resurse proprii',
  contact_method: 'Telefonic',
  informari: 'on',
  [HONEYPOT_FIELD]: '',
  [ELAPSED_FIELD]: '45000',
};

// The submissions that filled info@nosto.ro's spam folder in Dec 2026.
const bot = {
  ...real,
  prenume: 'Fantastic win-> https://share.google/M29Pr5aEY7lU50A4e',
  nume: 'Fantastic win-> https://share.google/M29Pr5aEY7lU50A4e',
  telefon: '+11054061211',
  email: 'someone@gmail.com',
};

test('a real submission passes with its fields normalised', () => {
  const result = checkSubmission(real);
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  assert.deepEqual(result.fields.intereseaza, ['2 Camere', '2.5 Camere']);
  assert.deepEqual(result.fields.modalitate, ['Resurse proprii']);
  assert.equal(result.fields.informari, true);
});

test('Romanian names with diacritics and hyphens pass', () => {
  const result = checkSubmission({ ...real, prenume: 'Ana-Maria Ștefania', nume: 'Țăran-Iliescu' });
  assert.equal(result.kind, 'ok');
});

test('the December spam is dropped for the link in the name', () => {
  assert.deepEqual(checkSubmission(bot), { kind: 'spam', reason: 'link-in-name' });
});

test('names with a bare domain or markup are dropped', () => {
  for (const prenume of ['Visit bit.ly now', 'www.example', '<b>hi</b>', 'Prize share.google/x']) {
    assert.equal(checkSubmission({ ...real, prenume }).kind, 'spam', prenume);
  }
});

test('a filled honeypot is dropped', () => {
  assert.deepEqual(checkSubmission({ ...real, [HONEYPOT_FIELD]: 'x' }), {
    kind: 'spam',
    reason: 'honeypot',
  });
});

test('a submission without timing, or faster than 3 s, is dropped', () => {
  const { [ELAPSED_FIELD]: _omit, ...untimed } = real;
  assert.deepEqual(checkSubmission(untimed), { kind: 'spam', reason: 'no-timing' });
  assert.deepEqual(checkSubmission({ ...real, [ELAPSED_FIELD]: '800' }), {
    kind: 'spam',
    reason: 'too-fast',
  });
});

test('missing or malformed fields are rejected as invalid, not spam', () => {
  assert.equal(checkSubmission({ ...real, mesaj: '  ' }).kind, 'invalid');
  assert.equal(checkSubmission({ ...real, email: 'not-an-email' }).kind, 'invalid');
  assert.equal(checkSubmission({ ...real, telefon: '12' }).kind, 'invalid');
  assert.equal(checkSubmission(null).kind, 'invalid');
  assert.equal(checkSubmission([]).kind, 'invalid');
});

test('the email escapes markup and keeps line breaks in the message', () => {
  const result = checkSubmission({ ...real, mesaj: 'Salut <a href="x">link</a>\nMulțumesc' });
  assert.equal(result.kind, 'ok');
  if (result.kind !== 'ok') return;
  const html = emailHtml(result.fields);
  assert.ok(html.includes('Salut &lt;a href=&quot;x&quot;&gt;link&lt;/a&gt;<br>Mulțumesc'));
  assert.ok(!html.includes('<a href'));
  assert.equal(emailSubject(result.fields), 'Mesaj nou de contact de la Vasile Pop');
});

test('the blocked message points to the direct email and phone', () => {
  assert.equal(
    blockedMessage('info@nosto.ro', '0723617123'),
    'Mesajul nu a putut fi trimis. Vă rugăm să ne scrieți direct la info@nosto.ro sau să ne sunați la 0723617123.'
  );
});
