import type { APIRoute } from 'astro';
import { Resend } from 'resend';
import contact from '../../config/contact';
import { blockedMessage, checkSubmission, emailHtml, emailSubject } from '../../utils/contactForm';

// This is necessary for the API route to be server-rendered
export const prerender = false;

const resend = new Resend(import.meta.env.RESEND_API_KEY);

export const POST: APIRoute = async ({ request }) => {
  try {
    let data: unknown;
    try {
      data = await request.json();
    } catch {
      data = null;
    }

    const result = checkSubmission(data);

    if (result.kind === 'invalid') {
      return new Response(JSON.stringify({ message: result.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Nothing is mailed. The sender is told, with the email address and phone
    // number to use instead, in case a real buyer tripped a check.
    if (result.kind === 'spam') {
      console.warn(`contact form: dropped submission (${result.reason})`);
      return new Response(
        JSON.stringify({
          message: blockedMessage(contact.email, contact.phone),
          blocked: true,
          email: contact.email,
          phone: contact.phone,
        }),
        {
          status: 422,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    const { fields } = result;

    await resend.emails.send({
      from: 'request@nosto.ro',
      to: 'info@nosto.ro',
      replyTo: fields.email,
      subject: emailSubject(fields),
      html: emailHtml(fields),
    });

    return new Response(JSON.stringify({ message: 'Mesaj trimis cu succes!' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error(error);
    return new Response(JSON.stringify({ message: 'A apărut o eroare la trimiterea mesajului.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
