// Server-side checks for the contact form (src/pages/api/send-email.ts).
//
// Bots post to the endpoint with spam links in the name fields. The mails go
// to info@nosto.ro, Gmail learns that mail from request@nosto.ro is spam, and
// real leads end up in the spam folder along with it. So a submission is
// dropped when:
// - the honeypot field, hidden from people, is filled in;
// - it arrives less than MIN_FILL_MS after the form was shown, or without that
//   timing at all (only a script posting directly omits it);
// - a name contains a link or markup.
// Nothing is mailed for a dropped submission, and it is not a lead. The sender
// is told so and given the email address and phone number, so a real buyer the
// checks catch by mistake can still reach Nosto.

// A name browsers' autofill has no heuristic for, so a real visitor's browser
// never fills it in.
export const HONEYPOT_FIELD = 'ref_code';
export const ELAPSED_FIELD = 'fill_ms';
export const MIN_FILL_MS = 3000;

export function blockedMessage(email: string, phone: string): string {
  return `Mesajul nu a putut fi trimis. Vă rugăm să ne scrieți direct la ${email} sau să ne sunați la ${phone}.`;
}

const MAX_NAME = 80;
const MAX_PHONE = 40;
const MAX_EMAIL = 254;
const MAX_MESSAGE = 5000;

export type ContactFields = {
  prenume: string;
  nume: string;
  telefon: string;
  email: string;
  mesaj: string;
  informari: boolean;
  intereseaza: string[];
  modalitate: string[];
  contact_method: string[];
};

export type CheckResult =
  | { kind: 'ok'; fields: ContactFields }
  | { kind: 'invalid'; message: string }
  | { kind: 'spam'; reason: string };

const LINK_OR_MARKUP =
  /https?:|www\.|:\/\/|[<>]|\b[a-z0-9-]+\.(?:com|net|org|google|ru|xyz|top|info|io|ly|link)\b/i;
const EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const list = (value: unknown): string[] =>
  (Array.isArray(value) ? value : [value])
    .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
    .map((v) => v.trim().slice(0, 100))
    .slice(0, 10);

export function checkSubmission(data: unknown): CheckResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return { kind: 'invalid', message: 'Cerere invalidă.' };
  }
  const body = data as Record<string, unknown>;

  if (text(body[HONEYPOT_FIELD]) !== '') return { kind: 'spam', reason: 'honeypot' };

  const elapsed = Number(body[ELAPSED_FIELD]);
  if (!Number.isFinite(elapsed)) return { kind: 'spam', reason: 'no-timing' };
  if (elapsed < MIN_FILL_MS) return { kind: 'spam', reason: 'too-fast' };

  const fields: ContactFields = {
    prenume: text(body.prenume),
    nume: text(body.nume),
    telefon: text(body.telefon),
    email: text(body.email),
    mesaj: text(body.mesaj),
    informari: Boolean(body.informari),
    intereseaza: list(body.intereseaza),
    modalitate: list(body.modalitate),
    contact_method: list(body.contact_method),
  };

  if (!fields.prenume || !fields.nume || !fields.telefon || !fields.email || !fields.mesaj) {
    return { kind: 'invalid', message: 'Toate câmpurile sunt obligatorii.' };
  }

  if (LINK_OR_MARKUP.test(fields.prenume) || LINK_OR_MARKUP.test(fields.nume)) {
    return { kind: 'spam', reason: 'link-in-name' };
  }

  if (
    fields.prenume.length > MAX_NAME ||
    fields.nume.length > MAX_NAME ||
    fields.telefon.length > MAX_PHONE ||
    fields.email.length > MAX_EMAIL ||
    fields.mesaj.length > MAX_MESSAGE
  ) {
    return { kind: 'invalid', message: 'Unul dintre câmpuri este prea lung.' };
  }

  if (!EMAIL.test(fields.email)) {
    return { kind: 'invalid', message: 'Adresa de email nu este validă.' };
  }

  if (fields.telefon.replace(/\D/g, '').length < 6) {
    return { kind: 'invalid', message: 'Numărul de telefon nu este valid.' };
  }

  return { kind: 'ok', fields };
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const choices = (values: string[]) =>
  values.length > 0 ? escapeHtml(values.join(', ')) : 'Nu a fost specificat';

export function emailSubject(fields: ContactFields): string {
  return `Mesaj nou de contact de la ${fields.prenume} ${fields.nume}`.replace(/[\r\n]+/g, ' ');
}

export function emailHtml(fields: ContactFields): string {
  const e = escapeHtml;
  return `
        <h3>Mesaj nou de contact</h3>
        <p><strong>Prenume:</strong> ${e(fields.prenume)}</p>
        <p><strong>Nume:</strong> ${e(fields.nume)}</p>
        <p><strong>Telefon:</strong> ${e(fields.telefon)}</p>
        <p><strong>Email:</strong> ${e(fields.email)}</p>
        <p><strong>Mă interesează:</strong> ${choices(fields.intereseaza)}</p>
        <p><strong>Modalitate de achiziție:</strong> ${choices(fields.modalitate)}</p>
        <p><strong>Cum dorește să fie contactat:</strong> ${choices(fields.contact_method)}</p>
        <p><strong>Mesaj:</strong></p>
        <p>${e(fields.mesaj).replace(/\n/g, '<br>')}</p>
        <p><strong>Acceptă informări comerciale:</strong> ${fields.informari ? 'Da' : 'Nu'}</p>
      `;
}
