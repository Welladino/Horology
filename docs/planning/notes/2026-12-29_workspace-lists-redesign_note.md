# One design for the workspace lists

- **Problem.** Lists looked different on each page, records did not link to each other, and changing a status meant opening the item.
- **Lists.** On computers, every list is grouped, with an arrow, a name or status chip and a count. Column headings sit inside each group, and only they have lines between columns. `WorkTable.vue` draws Pipeline and Decisions, which can also sort. `ListTable.vue` draws the other pages. Shared styles are in `wide.css`. Phones keep their own lists.
- **Changing work from the list.** Status, Agent and Agent status are chips that open a menu (`StatusMenu.vue`). The choices are in `features/moves.js`, and the script checks each one again before saving. While a local run is open, an item keeps its agent and run location.
- **Links.** Goals, items, decisions, documents and pages link to each other (`features/links.js`). An opened item shows them as Connected work.
- **Menu.** Proposals and Activity are menu entries beside Goals, as Entities and Documents already were. The landing cards on Goals and Records are gone, and `#goals` opens the list of goals. Phones move between these pages with the menu too, so their docks hold only filters and actions.
- **Filters and numbers.** The filter strip at the left edge and the number cards at the top are gone. One button on the secondary bar opens a pop-up with whichever the page has (`PagePanel.vue`, `PanelButton.vue`). Filters take more than one choice in a group and apply on Show, not on each click (`useFilters.js`, `FilterGroups.vue`). The older-source notice on Records and the sync line on Documents moved into the pop-up. On phones the same content is a bottom sheet, opened from Filters in the dock.
- **Runner.** The computer runner no longer requires a Google login.
- **Release.** The script is release 3. The site works with release 2, except for Status changes and setting Plan or Ready back to No action.
- **Not changed.** The entity map and the goal trace keep their design. MCP stays as cards, because each service has its own setup steps.
