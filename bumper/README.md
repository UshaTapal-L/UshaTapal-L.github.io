# Bumper: Home, For Merchants and For Clients redesign

A redesign of bumper360.com's three pages, built as a static site (HTML, CSS and vanilla JS, with no build step).

| Page | File |
|---|---|
| Home | `index.html` |
| For merchants | `merchant.html` |
| For clients | `client.html` |

Shared styles are in `css/styles.css` and shared behaviour is in `js/main.js`.

## What changed and why

**Home**
- The hero now splits the two audiences straight away ("I'm a brand" / "I run an app or programme"), so nobody has to scroll to find their path.
- Bank partner logos and the 105 Mn+ / 1,000+ / 14+ yrs proof sit right under the hero.
- The large festive banner is replaced by a slim seasonal ribbon at the top, which is easy to swap or remove.
- A new "Ten ways to reward a customer" carousel uses the existing offer creatives.

**For merchants**
- An interactive "Pick how to reward" builder in the hero updates the phone preview live.
- A four-step journey with a small UI for each step: setup, offer, bank app, checkout.
- A "You only pay when you sell" section explains the ₹0 upfront, commission-on-sales model with the illustrative invoice.
- A dashboard section, with the illustrative numbers clearly labelled as such.

**For clients**
- "Who we work with" is now an interactive tab set: Banks, Corporates, Loyalty.
- "What you get" is a bento grid of the six benefits.
- A dark "Choose. Integrate. Track." section.
- Two FAQs added, using wording already on the site: cost, and data protection.

**Across all pages**
- Content is visible without JavaScript. The live site hides whole sections until GSAP animations run; here, animations only enhance.
- No GSAP or Lottie dependencies, and each page's HTML is about 25 KB, against about 500 KB on the live site.
- Navigation labels are consistent: "For merchants" / "For clients".
- The menu, modal, focus states and keyboard tabs are accessible, and reduced-motion is respected.

## Demo form

The form keeps the live site's contract: it POSTs JSON to `<meta name="lead-endpoint" content="/api/lead">` with the fields `type, organisation_name, organisation_type, full_name, role, email, contact_number, page`.

If that endpoint doesn't exist, for example on a preview deploy, the form opens a pre-filled email to support@bumper360.com so no lead is lost.

## Deploy on Vercel

1. Go to vercel.com and choose **Add New… → Project**, then import this GitHub repository.
2. Set **Root Directory** to `bumper`. Framework preset: **Other**. No build command.
3. Click **Deploy**.

## Run locally

```bash
cd bumper && python3 -m http.server 4173
```
