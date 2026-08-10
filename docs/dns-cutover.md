# DNS cutover: kellertlabs.com to Vercel

Everything on the Vercel side is done. What remains is five record edits in the
Squarespace DNS panel, which has no API, so it has to be you.

**Read this first:** the domain's nameservers stay at Squarespace. Do not move
them to Vercel. The zone is DNSSEC-signed (there is a DS record at the `.com`
registry) and Vercel does not support DNSSEC, so delegating to Vercel without
first removing the DS record breaks validation of the entire zone at Google,
Cloudflare, Quad9 and most AU resolvers. That includes MX, which means mail
stops, with recovery gated by a 24 hour DS TTL. darce.app got away with the
nameserver move only because it has no DS record. This domain does.

## Already done

- `kellertlabs.com` and `www.kellertlabs.com` added to the `kellertlabs-web`
  project, both `verified: true`.
- `www` set to redirect to the apex with a 308, at the Vercel edge rather than
  in `next.config.ts`, so it never invokes the app.
- Deployment protection checked: `ssoProtection.deploymentType` is
  `all_except_custom_domains`, so the live domain is public the moment DNS
  points at it. No toggle needed for this.
- Full zone snapshot in `docs/dns-snapshot-*.txt`. That file is the rollback.

## The five edits

In Squarespace: Domains → kellertlabs.com → DNS Settings.

**Delete these five records.**

| Type | Host | Value |
|---|---|---|
| A | @ | 198.185.159.144 |
| A | @ | 198.185.159.145 |
| A | @ | 198.49.23.144 |
| A | @ | 198.49.23.145 |
| CNAME | www | ext-sq.squarespace.com |

**Add these three.** TTL 300 if the panel offers it, otherwise leave the default.

| Type | Host | Value |
|---|---|---|
| A | @ | `216.198.79.1` |
| A | @ | `64.29.17.1` |
| CNAME | www | `29ffce6df3ef5c7d.vercel-dns-017.com` |

These are this project's own values, read from Vercel's API, not the ones in the
public documentation. Vercel's docs name `76.76.21.21` and
`cname.vercel-dns.com`; for this project those are its **second** choice. Use
the values above.

**Do not touch anything else.** Specifically leave alone:

- `MX` → `1 smtp.google.com`
- `TXT @` → the SPF record and the `google-site-verification` record
- `TXT _dmarc` → the DMARC policy
- `TXT google._domainkey` → the DKIM key
- `CNAME _domainconnect`
- the four `NS` records, and DNSSEC

Mail is fully configured on this domain (MX, SPF, DKIM and DMARC are all live),
so there is more to lose here than a website. Every record above is untouched by
this cutover by design, and the verifier checks each one afterwards.

## One thing to check while you are in there

If the domain is still "connected" to a Squarespace site, disconnect it.
Otherwise Squarespace can re-assert its own A records and silently revert the
site to the parking page. Mail is unaffected either way.

## Verify

```bash
node scripts/verify-dns.mjs
```

Twelve checks: six that mail and DNSSEC are untouched, six that the site moved.
Run it against the authoritative server for an instant answer, skipping
propagation:

```bash
node scripts/verify-dns.mjs --auth
```

Expect the web checks to keep failing on public resolvers until the old TTL
(14400, so up to four hours) expires. The authoritative run tells you
immediately whether the edits are correct.

Then the four-way mail test, which no script can do for you:

1. Personal Gmail → your Workspace address. Should arrive within a minute.
2. Workspace → that Gmail. Open "Show original" and confirm `SPF: PASS`,
   `DKIM: PASS` and `DMARC: PASS`.
3. Reply on that thread and confirm it lands.
4. Send to `nosuchuser@kellertlabs.com` and confirm you get a Google 550 bounce,
   not a DNS or no-MX failure. That proves resolution is reaching Google rather
   than a stale cached MX still working locally.

Repeat 2 and 4 about six hours later, once the old TTLs have expired everywhere.

## Rollback

Delete the three new records, re-create the five deleted ones from the snapshot.
At the old 14400 TTL this takes up to four hours to take effect; if you lowered
the TTL to 300 first, about five minutes. Mail is unaffected in every branch,
because mail records are never touched.
