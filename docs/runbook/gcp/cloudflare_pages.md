# Publish agents' pages with your own Cloudflare Pages

Optional. Agents can turn finished work into a web page. Without this, the page is saved as a file in your Drive's Synthesis folder. With it, the page also gets a private link that only you can open, listed on the workspace's **Artifacts** screen.

The easiest way through is the [Cloudflare Pages page of the setup guide](https://horology.horology-1e6.workers.dev/setup/add-cloudflare-pages/), which gives your agent a prompt that follows this page.

**Status:** the Cloudflare steps follow its documentation of December 2026. The whole route has not been run in a new account yet.

## How it works

Agents never hold a Cloudflare key. They call `publish_synthesis` on [your gateway](own_gateway.md). Before every upload it checks that both of the project's addresses are locked to named emails in your workspace, and refuses if they aren't. Each item gets its own address, `pipeline-ID.PROJECT_NAME.pages.dev`.

## Before you start

- [Your own gateway](own_gateway.md) is running in your Google Cloud and your agent is connected to it.
- A [Cloudflare](https://dash.cloudflare.com/sign-up) account with **Zero Trust** turned on. Choose a team name and the **Free** plan. Cloudflare asks for payment details, but doesn't charge for that plan.
- Node.js 22 or later.

Run everything from the Horology folder, in Terminal on a Mac, or Git Bash on Windows. `PROJECT_ID`, `PROJECT_NUMBER`, `YOUR_EMAIL` and `WORKSPACE` are the same as in [the Google Cloud runbook](own_cloud.md#before-you-start). Also replace:

| Placeholder | Where to find it |
| --- | --- |
| `PROJECT_NAME` | You choose it in step 1. Lowercase letters, digits and hyphens |
| `ACCOUNT_ID` | `npx wrangler whoami` shows it |

## 1. Create an empty Pages project

```bash
npx wrangler login
```

```bash
npx wrangler pages project create PROJECT_NAME --production-branch main
```

**Check:** the address it prints is exactly `PROJECT_NAME.pages.dev`. If Cloudflare added characters, the name was taken. Delete that project with `npx wrangler pages project delete` and its name, and choose a less common one.

## 2. Lock both addresses to your email

A new project's pages are public until you do this. In the Cloudflare dashboard:

1. Open **Workers & Pages**, your project, then **Settings**, and select **Enable access policy**. This locks each item's address.
2. Select **Manage** on that policy. Under **Access → Applications**, choose your project and **Configure**. In **Public hostname**, delete the `*` from **Subdomain** and save. Rename the application if it reports an error. It now locks the main address instead.
3. Go back to the project's **Settings** and select **Enable access policy** again.
4. There are now two applications, one for `PROJECT_NAME.pages.dev` and one for `*.PROJECT_NAME.pages.dev`. In each, keep one policy with the action **Allow** and one **Include** rule, **Emails**, with `YOUR_EMAIL`. Remove every other rule and policy.

New Zero Trust accounts sign visitors in with their Cloudflare account. If `YOUR_EMAIL` isn't your Cloudflare email, add **One-time PIN** under **Zero Trust → Integrations → Identity providers**.

**Check:** open both `https://PROJECT_NAME.pages.dev` and `https://test.PROJECT_NAME.pages.dev` in a private window. Each must ask you to sign in.

## 3. Create the token

In Cloudflare, open **API Tokens**, select **Create Token**, then **Custom Token**. Give it two permissions, on this account only:

| Permission | Level |
| --- | --- |
| Account, Cloudflare Pages | Edit |
| Account, Access: Apps and Policies | Read |

Run this yourself, in your own terminal rather than through an agent. It waits for you to paste the token and press Enter. The paste stays hidden:

```bash
echo "Paste the Cloudflare token"; read -rs v; printf %s "$v" | gcloud secrets create horology-gateway-cloudflare --data-file=- --project=PROJECT_ID; unset v
```

## 4. Give it to the gateway

```bash
gcloud secrets add-iam-policy-binding horology-gateway-cloudflare --project=PROJECT_ID --member=serviceAccount:mcp-gateway@PROJECT_ID.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor
```

```bash
gcloud run services update mcp-gateway --project=PROJECT_ID --region=us-central1 --update-secrets=CLOUDFLARE_PAGES_API_TOKEN=horology-gateway-cloudflare:1 --update-env-vars=CLOUDFLARE_ACCOUNT_ID=ACCOUNT_ID
```

## 5. Register the project

List the two Access applications. The token goes from Secret Manager to Cloudflare without being shown:

```bash
printf 'Authorization: Bearer %s' "$(gcloud secrets versions access latest --secret=horology-gateway-cloudflare --project=PROJECT_ID)" | curl -s -H @- https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/access/apps | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const r=JSON.parse(s);if(!r.success)console.log(r.errors);else for(const a of r.result)console.log(a.id,a.domain)})'
```

`MAIN_APP_ID` is the one beside `PROJECT_NAME.pages.dev`, and `PREVIEW_APP_ID` the one beside `*.PROJECT_NAME.pages.dev`. Define a short name in the same terminal, then use it:

```bash
owner() { file="$1"; shift; docker compose -p horology-local --env-file scripts/ops/local/.env -f scripts/ops/local/compose.yaml run --rm -T --no-deps migrate sh -c 'DATABASE_URL="$NEON_DATABASE_URL" python - "$@"' sh "$@" < "scripts/ops/mcp/$file.py"; }
```

```bash
owner pages register WORKSPACE PROJECT_NAME MAIN_APP_ID PREVIEW_APP_ID
```

```bash
owner pages enable WORKSPACE
```

`owner access user show YOUR_EMAIL` must list exactly one workspace. Publishing refuses an email that belongs to several.

## 6. Test it

1. Ask your agent to publish a short test page for an item, with the page name `test` and nothing private in it.
2. Open the link in a private window. It must ask you to sign in, then show the page.

**Expected result:** `publish_synthesis` returns `published` and a link, and the page appears on the **Artifacts** screen.

## If something fails

| Problem | What to do |
| --- | --- |
| `needs_admin_setup`, not configured for this workspace | Run step 5 again. `owner pages list` must show `enabled` |
| `needs_admin_setup`, Cloudflare Access is missing | A policy allows more than your email, an application's address is wrong, the token lacks a permission, or `ACCOUNT_ID` is wrong. Compare with steps 2 to 4 |
| `needs_admin_setup`, not uniquely assigned | Your email belongs to no workspace or to several. Check `owner access user show YOUR_EMAIL` |
| The token was saved wrong | `gcloud secrets versions add horology-gateway-cloudflare --data-file=- --project=PROJECT_ID`, then run step 4's second command again with `:2` |

## Stop, or remove it

Stop publishing. Published pages stay up:

```bash
owner pages disable WORKSPACE
```

To remove it, also delete the token in Cloudflare. Taking someone out of the workspace doesn't take them out of Cloudflare, so also remove their email from both Access policies.

> **Warning:** `npx wrangler pages project delete PROJECT_NAME` deletes every published page. The copies in Drive stay. Delete the project before its Access applications, or its pages become public.
