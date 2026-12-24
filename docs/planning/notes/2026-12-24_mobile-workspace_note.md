# Implementation Note

## Topic
- mobile-workspace

## Context
- On phones the workspace stacked its side panels under the page, so filters, run controls and the review form were far from where they were needed.

## Decision
- **The menu stays the menu.** The hamburger opens the same see-through workspace menu as on the web, over the whole screen. Pages are not in the dock, because a page bar directly above the phone browser's own buttons feels crowded.
- **A dock per page** holds that page's filters, search, panels and actions, as equal buttons.
- **Side panels become bottom sheets.** One component, `SheetPanel.vue`, renders the ordinary side panel on wide screens and a sheet at 850px and under. Filters keep the web's radio buttons and checkboxes.
- **One list style.** Every list uses the same group and row (`PhoneGroup.vue`, `PhoneRow.vue`). Groups always start collapsed. There are no quick filter buttons or summary cards above a list.
- **One set of sizes.** Margins are 16px. Text is 16px, 14px or 12px, with 18px for the header and 20px for a page's own title.
- **New item and Edit item stay full pages**, with less-used fields under More details and their buttons in the dock.

## Rationale
- A first version reused the wide-screen layouts and only moved the panels into sheets. Lists opened expanded, filters looked different from the web and sizes varied from page to page, so it was replaced by layouts made for phones.
- Phone layouts reuse each page's existing data and actions, so only the presentation differs.

## Impact
- Current behaviour: [Apps Script architecture](../../architecture/subscription-agents/apps-script.md), under Founder review web page.
- Checks: unit tests, build and size budget. Every page and sheet was captured in headless Chrome at 390px on sample data and measured for overflow at 390px and 340px, and the main actions were tapped through. Desktop pages were compared with the previous commit's screenshots. It was not tried on a physical phone or with live data.
