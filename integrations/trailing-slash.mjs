// One URL per page: /contact -> 308 -> /contact/, matching the canonical URLs
// and the sitemap. Vercel otherwise serves both forms.
//
// Astro's own `trailingSlash: 'always'` is not used because it applies to every
// path, and two must stay as they are:
// - /multumim: the Google Ads lead conversion is an exact match on that URL, so
//   redirecting it would silently stop conversions from being counted;
// - /api/send-email: the contact form posts there.
//
// Like agent-markdown.mjs, this edits the config.json the adapter has written.

import { readFile, writeFile } from 'node:fs/promises';

const KEEP_AS_IS = new Set(['', '404', 'multumim']);

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Returns a copy of a Build Output API config that redirects the slashless form
 * of each built page. Vercel carries the query string (gclid, rooms) over.
 */
export function addTrailingSlashRedirects(config, pathnames) {
  const pages = [
    ...new Set(pathnames.map((pathname) => pathname.replace(/^\/+|\/+$/g, ''))),
  ].filter((page) => !KEEP_AS_IS.has(page));
  if (pages.length === 0) throw new Error('trailing-slash: no pages to redirect');

  const routes = structuredClone(config.routes ?? []);
  const filesystem = routes.findIndex((route) => route.handle === 'filesystem');
  if (filesystem === -1) throw new Error('trailing-slash: no `handle: filesystem` route found');

  routes.splice(filesystem, 0, {
    src: `^/(${pages.sort().map(escapeRegex).join('|')})$`,
    headers: { Location: '/$1/' },
    status: 308,
  });
  return { ...config, routes };
}

/** @returns {import('astro').AstroIntegration} */
export default function trailingSlash() {
  let root;
  return {
    name: 'trailing-slash',
    hooks: {
      'astro:config:done': ({ config }) => {
        root = config.root;
      },
      'astro:build:done': async ({ pages, logger }) => {
        const file = new URL('.vercel/output/config.json', root);
        const config = JSON.parse(await readFile(file, 'utf-8'));
        const patched = addTrailingSlashRedirects(
          config,
          pages.map((page) => page.pathname)
        );
        await writeFile(file, JSON.stringify(patched, null, '\t'));
        logger.info('Added trailing-slash redirects to .vercel/output/config.json');
      },
    },
  };
}
