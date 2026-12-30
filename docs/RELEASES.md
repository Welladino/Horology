# Horology releases

One release number covers the site, the Apps Script workspace script, the skills and the MCP services. It lives in [`release.json`](../release.json). The site works with a script of the current release or the one before; an older script gets an update screen.

## How to update your workspace script

When **Update** appears in the workspace's top bar, press it and paste its prompt into Claude Code or Codex. By hand, from your clone of this repository:

```bash
git pull
```

```bash
cd google_appscript/pipeline-decisions && npm install && npm run update
```

`npm run update` runs the tests, pushes the code and moves your existing web app deployment to the new version, so its address stays the same. Then open **Set up → Check your Sheets** in the workspace: if a release added tabs or columns, it lists them with **Add missing**. Full steps: [setup runbook](runbook/setup/setup.md).

## Release 3 — 29 December 2026

- **Change Status from the Pipeline list:** park, reject, bring back or reopen an item without opening it. Other statuses still move when an agent finishes or you decide.
- **Change Agent status from the list:** choose Plan or Ready, or set it back to No action before a run starts.
- **Choose the agent from the list:** pick Claude Code, Codex, ChatGPT, Hermes, Manual or no agent. An item an agent is working on keeps its agent.
- **ChatGPT Work is now ChatGPT:** after updating the script, change the name in the **Agent type** drop-down on your Pipeline's Master tab, the **Suggested agent** drop-down on Proposals if it has one, and any rows that use it. The old name is no longer accepted.
- **One look for every list:** on a computer, lists are grouped, with column headings inside each group and coloured status chips.
- **One pop-up for filters and information:** the Filters button at the top of a list opens both, so lists use the whole width. You can pick more than one choice in each group, and the list changes when you press Show.
- **Straight to the page:** a row on Pipeline or Decisions opens its page, and going back shows the list as you left it.
- **Trace without leaving the page:** Trace, and a document link anywhere, open a panel over the page you are on.
- **A clearer next step:** Done when, Progress and Still open each have their own card.
- **Clearer item and decision pages:** the next step comes before the brief, a decision starts with its options, and the white cards are gone.
- **A simpler Computers page:** each computer has one short list with Hermes in it, and details open in a side panel. The start command no longer needs a Google login, and you can set the folder it uses. The Local runs switch is gone. The page says whether the runner is running, and **Check the runner** makes sure. To stop new work, stop the runner.
- **An Overview page:** the workspace opens on it after you sign in. It lists decisions and proposals waiting for you, problems to fix and goals to watch, then what agents are working on.
- **A clearer MCP page:** it shows the document graph and the gateway, with which of your tools are connected to each. The list for other services is gone, because agents never read it. Claude and Codex stay connected to anything you added.
- **Simpler editing:** you write on the left and pick from drop-downs on the right, for new items and edits. Goals are picked by name, and your changes are outlined until you save.
- **Clearer revising:** when you revise a decision, the panel shows the outcome now and what it becomes, for the decision and its item.
- **Panels you can close:** every side panel has an X, and side panels and pop-ups have a white bar and one main button. Pages without filters have an information button there.
- **Proposals and Activity in the menu:** each opens straight from the workspace menu, like Documents and Entities. The cards that led to them are gone.
- **Records is gone:** it repeated the Pipeline, Decisions and Documents lists. Documents is now grouped by the item each document was written for, with digests in one group. The Overview says when open work is built on a document that has a newer version.
- **Pages open with their last data:** going back to a list, or to an item you opened before, shows it straight away and updates it behind. This lasts until you reload the site.
- **Created date:** the Pipeline list shows when each item was added.
- **Connected work:** goals, items, decisions, documents and artifacts link to each other.
- **Two data specialists:** the data analyst answers questions from your data, and the data scientist makes forecasts, experiments and simulations. Both save a Python notebook and a short findings document, and a Google Sheet when you'll work with the numbers.
- **Pages is now Artifacts:** the screen lists pages, notebooks, Google Sheets, slides, images and data files, with their type. Notebooks and Sheets that agents make no longer get a Document ID; the findings document is the record. After updating the script, **Check your Sheets** on the Set up page adds the **Type** column to the Document Index's Pages tab.
- **Usual folders for a new area:** a new domain or business offers Strategy, Research, Synthesis, Assets and Brand, ready ticked, plus one Digests folder for the workspace. Existing folders stay as they are.
- **Digest and Analysis templates:** the daily digest follows a template you can change. An existing workspace needs both added to its Templates tab.

## Release 2 — 25 December 2026

- **Set up in the browser first:** copy the Pipeline with its script, publish it in Google, and press **Create my workspace**. It copies the registers and templates, links them, sets your time zone and turns on the triggers. The site's setup page shows every step. You need clasp only for your first script update.
- **Your own time zone:** dates the workspace writes follow your Pipeline's time zone (**File → Settings** in the Sheet).
- **Windows:** the setup commands also work there. In PowerShell, type `.\horology.cmd`.
- **Two setup commands:** `./horology database` saves your Neon connection string without showing it, and `./horology check` lists what your computer still needs.
- **One command to install:** `./horology setup` runs the document graph on your computer, keeps its records in your own Neon database and installs the skills. Searching your Drive documents needs your own Google Cloud. Steps: [local install](runbook/setup/local_install.md).
- **Your own MCP services:** the MCP page now keeps the address of the document graph you run, on your computer or in your own cloud. Nobody asks anyone else for access. After updating, open **MCP** and save it.
- **Add any MCP service:** the MCP page has a list of your own services, with the commands to connect Claude and Codex. The gateway is no longer a fixed entry; an address you saved for it moves to your list.
- **Google Cloud guide:** steps and a prompt for running the document graph in your own project.
- **Gateway and Cloudflare Pages guides:** optional steps for running your own gateway in your Google Cloud, and for giving agents' pages a private link through it. A gateway that publishes pages now needs `CLOUDFLARE_ACCOUNT_ID`.
- **Hosting for a team:** a guide for one person to run the document graph and gateway for teammates, each with their own workspace.
- **"User" instead of "founder":** in the skills, the docs and the reasons the script adds to the Decision Register. Older rows keep their wording. Update the script and reinstall the skills to get it.
- **No Supabase tools in the gateway:** they are removed. Use Supabase's own connector instead.
- **Watchers use your gateway:** a watcher that can reach your gateway searches with it first, and falls back to Claude's or Codex's own web search. Existing watchers keep their old prompt until you ask your agent to update them.
- **Update button:** when your script is behind, **Update** appears in the top bar with a prompt your agent can follow, even if you've only set up in the browser.
- **Set up is one checklist** of what your Sheets still need, with a button for each fix. The Guide page is gone. The site's articles explain how Horology works.
- **Lighter script:** most pages are now worked out in the browser from your Sheet rows, so fixes to them arrive with the site. The site still works with a release 1 script, but the release 1 site can't use a release 2 script.
- **No built-in workspace:** the script no longer contains anyone's Pipeline or web app address. If the workspace says it doesn't know its Pipeline, open the Pipeline and choose **Extensions → Horology → Open Horology workspace** once.
- **Safer local document graph:** it refuses requests that come through another site's address. Run `./horology setup` again to get this.
- **Computer checks:** a gateway you haven't added is no longer shown as a problem.
- **Computer runner:** it uses the document graph address saved on the MCP page. Sign in once more if that service is in the cloud.
- **Hermes:** set `HOROLOGY_GRAPH_URL` in `hermes/.env` and `hermes/operator/.env`, and `HOROLOGY_GATEWAY_URL` in `hermes/operator/.env` if you use the gateway, before running the bootstrap again.

## Release 1 — 23 December 2026

- **The workspace runs on the Horology site** at `/app/`, connected to your own Apps Script. The script's own web address and the Sheets menu now show an **Open Horology** link instead of a workspace page. The web app's access must be **Anyone**; the script still only answers its owner.
- **Setup and updates from a clone:** `npm run setup` connects a copied Pipeline's script, pushes the code and creates the deployment; `npm run update` brings it up to date.
- **Release check:** the site reads the script's release and shows an update banner when it is behind.
- **Sheet check:** the Set up page lists tabs and columns a release needs and can add the missing ones.
- **Back button:** moving between workspace pages updates the address, so Back and bookmarks work.
