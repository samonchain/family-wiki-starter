// The gate. Every request to the site comes here first, and nothing is served without the family password.
//
// A reader gets in one of two ways: by typing the password on the page below, or by opening a link that carries
// it (`/?key=<password>`), which is what gets sent to relatives. Either way the browser is given a cookie that
// lasts 400 days and is renewed on every visit, so a device is asked once.
//
// The password is the secret SITE_PASSWORD, set on the Worker and kept out of the repository. The cookie is an
// HMAC made with the password as its key, so changing the password signs every device out, and there is no list
// of sessions to keep. With no password set, or one too short to be safe, the gate stays shut.
//
// To try it on your own computer: `npm run build`, then `npx wrangler dev --var SITE_PASSWORD:"some test words"`.

import family from '../../family.json';

const COOKIE = '__Host-family';
const MAX_AGE = 400 * 24 * 60 * 60; // the longest a browser will keep a cookie
const MIN_LENGTH = 8; // letters and digits; shorter than this and the gate refuses to open at all
const SIGN_OUT = '/sign-out';
// The site's mark and nothing else: the tab and home-screen icons, so the password page is not a blank tab.
const OPEN = new Set(['/favicon.svg', '/favicon-32.png', '/apple-touch-icon.png']);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // One address: www is sent on to the bare name, with the page asked for, before anything else is looked at.
    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.href, 301);
    }
    if (!['GET', 'HEAD', 'POST'].includes(request.method)) return text('Method not allowed', 405);
    if (OPEN.has(url.pathname) && request.method !== 'POST') return env.ASSETS.fetch(request);

    const password = normalize(env.SITE_PASSWORD);
    if (password.length < MIN_LENGTH) return text('The archive is closed: its password has not been set.', 503);
    const token = await sign(password);

    if (url.pathname === SIGN_OUT) {
      return page({ status: 200, message: 'You are signed out on this device.', action: '/', cookie: cookieHeader('', 0) });
    }

    // A password offered: in a link, or typed into the page.
    const key = url.searchParams.get('key');
    if (key !== null || request.method === 'POST') {
      const here = new URL(url);
      here.searchParams.delete('key');
      const back = here.pathname + here.search;
      const { success } = await env.ATTEMPTS.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
      if (!success) return page({ status: 429, message: 'Too many tries. Wait a minute, then try again.', action: back });
      const offered = normalize(key ?? (await typed(request)));
      if (offered.length >= MIN_LENGTH && same(await sign(offered), token)) {
        return new Response(null, { status: 303, headers: { Location: back, 'Set-Cookie': cookieHeader(token, MAX_AGE), ...closed() } });
      }
      // An old link in the hands of someone already signed in still works; it only loses its key.
      if (key !== null && same(cookie(request), token)) return new Response(null, { status: 303, headers: { Location: back, ...closed() } });
      const message = key !== null
        ? 'That link no longer works: the password has changed. Type the new one, or ask for a new link.'
        : 'Incorrect password. Try again.';
      return page({ status: 401, message, action: back });
    }

    if (!same(cookie(request), token)) {
      if (!(request.headers.get('Accept') ?? '').includes('text/html')) return text('Sign in first.', 401);
      return page({ status: 401, action: url.pathname + url.search });
    }

    // Signed in: serve the file, marked private, and renew the cookie whenever a page is opened.
    const asset = await env.ASSETS.fetch(request);
    const response = new Response(asset.body, asset);
    const cache = response.headers.get('Cache-Control');
    response.headers.set('Cache-Control', cache ? cache.replace(/\bpublic\b/, 'private') : 'private, no-cache');
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    if (request.headers.get('Sec-Fetch-Dest') === 'document') response.headers.append('Set-Cookie', cookieHeader(token, MAX_AGE));
    return response;
  },
};

// Capitals, spaces and punctuation do not count: "Copper Kettle 42" and "copper-kettle-42" are one password.
// Phones capitalise the first letter and add a space after the last, and nobody should be turned away for that.
function normalize(value) {
  return String(value ?? '').slice(0, 200).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function typed(request) {
  try {
    return (await request.formData()).get('password') ?? '';
  } catch {
    return '';
  }
}

async function sign(password) {
  const bytes = (s) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey('raw', bytes(password), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes('family-tree gate v1')));
  return Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
}

// Compared in the same time whether the first character differs or the last.
function same(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function cookie(request) {
  for (const part of (request.headers.get('Cookie') ?? '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) return rest.join('=');
  }
  return '';
}

function cookieHeader(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function closed() {
  return { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' };
}

function text(body, status) {
  return new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', ...closed() } });
}

const escape = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// The password page. It stands alone (the site's stylesheet and typeface are behind the gate) and names no one but the family.
// The password is shown as it is typed, not as dots: it is shared by the whole family, and typing blind on a
// phone is where people go wrong.
function page({ status, message, action, cookie }) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#f3ecdd">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<title>${escape(family.name)}</title>
<style>
  html { background: #f3ecdd; -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
  body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; color: #1f1a14;
    font: 20px/31px 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif; -webkit-font-smoothing: antialiased; }
  *, *::before, *::after { box-sizing: border-box; }
  main { width: 100%; max-width: 440px; padding: 32px 24px 64px; text-align: center; }
  h1 { margin: 0; font-size: 34px; line-height: 40px; font-weight: 500; }
  h1 i { color: #7a1f1f; }
  .sub { margin: 8px 0 0; padding-bottom: 24px; border-bottom: 1px solid #8a7d68; font-style: italic; color: #5a5044; }
  .note { margin: 24px 0 0; padding: 12px 16px; background: #faf6ec; border-left: 3px solid #7a1f1f; text-align: left; font-size: 18px; line-height: 27px; }
  form { margin-top: 24px; text-align: left; }
  label { display: block; font-size: 14px; line-height: 20px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; }
  input, button { width: 100%; min-height: 56px; margin-top: 8px; border-radius: 0; font: inherit; }
  input { padding: 8px 16px; background: #faf6ec; color: inherit; border: 1px solid #8a7d68; -webkit-appearance: none; appearance: none; }
  button { margin-top: 16px; background: #7a1f1f; color: #faf6ec; border: 1px solid #7a1f1f; cursor: pointer; }
  input:focus-visible, button:focus-visible { outline: 2px solid #7a1f1f; outline-offset: 2px; }
</style>
</head>
<body>
<main>
  <h1>${family.name.split('&').map(escape).join('<i>&amp;</i>')}</h1>
  <p class="sub">A private family archive</p>
  ${message ? `<p class="note" role="alert">${escape(message)}</p>` : ''}
  <form method="post" action="${escape(action)}">
    <label for="password">Family password</label>
    <input id="password" name="password" type="text" required autofocus autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go">
    <button type="submit">Open the archive</button>
  </form>
</main>
</body>
</html>`;
  const headers = { 'Content-Type': 'text/html; charset=utf-8', ...closed() };
  if (cookie) headers['Set-Cookie'] = cookie;
  return new Response(html, { status, headers });
}
