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

## The edits

In Squarespace: Domains → kellertlabs.com → DNS Settings. Squarespace will ask
you to re-verify with Google before it allows any change.

The panel groups records, which makes this simpler than record-by-record
deletion, and safer:

| Group | Contents | Action |
|---|---|---|
| **Squarespace Defaults** | 4x `A @`, `CNAME www`, **`HTTPS @`** | **Delete the whole preset** (trash icon on the group) |
| Squarespace Domain Connect | `CNAME _domainconnect` | Leave |
| Custom records | DKIM, google-site-verification, MX, DMARC, SPF | **Leave. This is all of your mail.** |

Deleting that one preset removes exactly the six web records and nothing else.
Every mail record lives in a different group and is not touched.

**The `HTTPS @` record is the reason to delete the preset rather than the four A
records individually.** It is a type 65 (SVCB/HTTPS) record carrying
`ipv4hint="198.185.159.144,..."`, pointing at Squarespace. Chrome, Safari and
Firefox all honour HTTPS RR, so leaving it behind would keep advertising
Squarespace's addresses after the A records had moved. A `dig` sweep of the
usual types does not show it: type 65 has to be asked for by name, and the
original snapshot missed it for exactly that reason. Its wire format is recorded
in the snapshot addendum.

**Then add these three** in Custom records. TTL 300 if the panel offers it.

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

Delete the three new records, then click **ADD PRESET** and re-add "Squarespace
Defaults". That restores all six original records in one action, including the
HTTPS record, and is more reliable than recreating them by hand from the
snapshot.

At the old 14400 TTL this takes up to four hours to take effect; if you lowered
the TTL to 300 first, about five minutes. Mail is unaffected in every branch,
because mail records are never touched.
