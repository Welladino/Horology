# Implementation Note

## Topic
- landing-page

## Context
- The landing page was nine numbered text sections. It explained the workflow but showed little of the product, and it looked too much like another of the author's sites.

## Decision
- **Pictures first.** The page opens with a headline that carries three small moving tiles (a gear, a watch dial and a work item's status), then the workspace window. Below are a moving row of the kinds of work agents save, six tiles on what Horology does, a short chat with an agent, what stays yours, the questions and a closing link to setup. The order of sections takes its lead from mobbin.com. The black page and watch parts are Horology's own.
- **Everything is drawn in HTML, CSS and SVG**, so there are no screenshots to go stale. Items and results shown are examples.
- **One small script, `public/home.js`,** moves everything on one 1.6 second tick. It changes text, transforms and data attributes, and `home.css` holds every state's look. It stops for visitors who ask for reduced motion, and the page is complete without it.
- **Landing styles moved to `home.css`.** `landing.css` keeps what every page shares and the reading pages.
- **Open workspace is a text link** under the two main buttons, because most visitors are new.
- **No customer logos or quotes**, since there are none to show.
- **The footer stays plain.** A version with a large HOROLOGY wordmark on lavender was tried in the mockup and dropped. The shared footer gains a Demo link.

## Impact
- First load is 13.5 kB compressed, within the 50 kB limit.
- Checks: `npm run ci`, and the built page in headless Chrome with the site's Content Security Policy at widths from 320 to 2560 pixels. The movement and the reduced-motion stop were checked too. It was not tried on a physical phone.
- Runbook: [landing page](../../runbook/setup/landing_page.md).
