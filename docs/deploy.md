# Putting the site online

The site is static files with one small Cloudflare Worker in front of them. The Worker is the gate: nothing is served without the family password. With no password set it serves nothing at all.

You need a [Cloudflare](https://dash.cloudflare.com/sign-up) account; the free plan is enough for most families.

## From your computer

In `site/`:

1. Sign in, once:

   ```bash
   npx wrangler login
   ```

2. Build and deploy:

   ```bash
   npm run build && npx wrangler deploy
   ```

   It prints the site's address, which will say that the archive is closed: its password has not been set.

3. Set the password. Use at least three words; capitals, spaces and punctuation are ignored.

   ```bash
   npx wrangler secret put SITE_PASSWORD
   ```

4. Open the address in a private window. It should ask for the password and show nothing else. Try the address of a photograph too (`/media/…`): it should refuse.

Send relatives the address and the password, or one link that carries it: `https://<address>/?key=<password>`. A device stays signed in for 400 days. Changing the password signs every device out.

## On every push

In the Cloudflare dashboard, open the Worker, then **Settings → Builds**, and connect the repository. Set the root directory to `site`, the build command to `npm run build` and the deploy command to `npx wrangler deploy`. Each push to `main` then updates the site. Cloudflare reads the Node version from `site/.node-version`.

## A name of your own

Add a `routes` entry to `site/wrangler.jsonc`, as the comment there shows, for a domain that is in your Cloudflare account.

## Limits

Cloudflare refuses any one file over 25 MB, and a site of more than 20,000 files on the free plan. Every file in `media/files/` is published behind the gate, so keep a larger scan elsewhere and a smaller copy here.

Other hosts will serve the files in `site/dist`, but not the gate. Do not put the site anywhere without one.
