# PRODUCT.md — Kellert Labs

Captured 2026-08-09 from decisions Kai made directly during the planning session
for this site. Product truth only. Visual decisions live in DESIGN.md.

## What this is

The website for **Kellert Labs Pty Ltd** (ACN 701 212 213, registered
2026-08-08, Australia), the parent studio of DARCE. Solo founder: Kai Kellert.

**Positioning:** a research studio for **human performance, broadly**. Health,
fitness, engineering, MMA. Deliberately not combat-sports-only, even though
combat sport is the only domain with a shipping product.

## The one thing this surface must do

Make a visitor think **"this is so cool."**

That is the entire KPI. There is no conversion goal, no funnel, no lead
capture, no forms, no waitlist, no newsletter, no email gate. If a proposed
change does not serve craft, restraint, or the interactive hero, it does not
belong on this site.

**Mode: Experience.** The visitor is inside the work. The artifact leads from
the first viewport and the interface recedes. It is not Persuade: there is
nothing to convert to.

## Audience

Technically literate visitors who will notice if something is faked: engineers,
founders, potential collaborators, press, and eventually app-store and platform
reviewers who need to see a credible company behind DARCE. This audience is the
reason the honesty framing below is a feature and not a liability.

## Product truth (do not contradict)

| Claim | Status |
|---|---|
| DARCE, movement analysis for combat athletes | **Shipping October 2026.** Real. Has its own brand and site at darce.app. |
| On-device pose inference | **Real and demonstrable.** It is running in the hero of this page. |
| WhisprLocal, on-device speech | Built, used daily, **unreleased**. |
| An agent runtime for one operator | Built, **unreleased**, not live. |
| Health research line | **Nothing built.** No code, no dataset. |
| Fitness research line | One weekend prototype that counted squats and was wrong about a third of the time. **Unreleased.** |

## The honesty framing (decided, do not soften)

Health, Fitness, Engineering and MMA are presented as four rows of a **public
register**, each with a status, a stated position, a literal inventory of what
exists including the word "nothing", and **a falsifier: what would prove the
line wrong**. Only MMA reads SHIPPING.

This was a deliberate choice over both "capability blocks" and a softer
research-agenda framing. The reasoning: presented as confident capabilities,
three of four are fake credentials that this audience spots in seconds, which
destroys the only KPI. Publishing the falsifier converts the absence of
evidence into the demonstration.

**Never** give these sections a logo wall, a testimonial, a "trusted by", a
fabricated metric, or a screenshot of something that does not exist. **Never**
add a register row that cannot state what would close it.

## Copy rules

- **No em dashes and no en dashes.** Anywhere, including alt text, meta
  descriptions and OG strings. Commas, periods, or restructure.
- Voice: technical, direct, dry, no fluff. A studio speaking, not a coach.
- Mono type is reserved for things that are true and countable. If a line
  cannot be checked, it does not get to be mono.
- The About section's copy is written from scratch and needs Kai's factual
  sign-off. The only existing bio material is a 2024 part-time-job resume that
  would undercut the positioning.

## Privacy is a product promise, not a policy page

The hero requests camera access and the published claim is that nothing leaves
the device. That claim is load-bearing under Australian Consumer Law s 18
regardless of the Privacy Act small-business exemption, so it must stay
literally true: no analytics event may carry pose data, no request may fire from
the pose module, and the on-page network counter must be a real measurement.

## Constraints

- Mobile-first responsive, but the camera experience is honestly labelled as
  better on a laptop rather than hidden on phones.
- The pose model must cost zero bytes until the visitor asks for it. Enforced by
  a build gate.
- Kellert Labs must not look like DARCE. See DESIGN.md.
- One outbound link on the whole site: darce.app.
