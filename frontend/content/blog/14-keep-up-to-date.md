---
title: Keep Horology up to date
description: One command moves your script to the new release, and the Set up page adds any new columns your sheets need.
kind: Set up
---

Horology has one release number for the site and the script. When a new release comes out, the workspace tells you.

- **One release behind:** a banner at the top of the workspace, with the steps. Everything still works.
- **Older than that:** the workspace shows only the update steps until you update.

What changed in each release is in the [release notes](https://github.com/Welladino/Horology/blob/main/RELEASES.md).

## Update

In Terminal, from your Horology folder:

```
git pull
cd google_appscript/pipeline-decisions
npm install
npm run update
```

`npm run update` checks the code, sends it to your script and publishes it at the same address, so you don't need to sign in again.

## Check your sheets

A release can need a new tab or column. In the workspace, open **Set up → Check Sheets → Check now**. If anything is missing, **Add missing** adds it at the end of the sheet. It never moves, renames or deletes anything you have.

## If the update stops

- **"clasp did not push"**: your script's settings were changed in the Apps Script editor. Run `npm run update -- --force` to replace them with Horology's.
- **"several deployments"**: it lists them. Choose yours with `npm run update -- --deployment` followed by its ID.
- **The tests failed**: nothing was changed. Run `git pull` again and retry; if it still fails, open an issue on GitHub.
