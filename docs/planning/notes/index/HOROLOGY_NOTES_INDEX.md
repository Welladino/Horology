# Horology Notes Index

Implementation notes under `docs/planning/notes/`, grouped by area. Add a row when a new note is created.

## Foundations

| Date | Note | Covers |
|------|------|--------|
| 2026-08-05 | [Founding decisions](../2026-08-05_horology-founding-decisions_note.md) | Why Hermes, the supervisor and subagent design, document storage |
| 2026-08-06 | [Test suite and dependency audit](../2026-08-06_test-suite-and-dependency-audit_note.md) | Unit and container tests, pip-audit, host isolation |

## Hermes

| Date | Note | Covers |
|------|------|--------|
| 2026-08-05 | [Kanban dispatch](../2026-08-05_hermes-kanban-dispatch_note.md) | The delegate_task truncation bug, kanban profiles, turn budgets and timeouts |
| 2026-08-05 | [Profiles and tools](../2026-08-05_hermes-profiles-and-tools_note.md) | Personas in the repo, the subagent index, skills and tools per profile |
| 2026-08-05 | [Hardening](../2026-08-05_hermes-hardening_note.md) | Localhost ports, egress firewall, toolset trimming, filesystem isolation |

## Subscription agents

| Date | Note | Covers |
|------|------|--------|
| 2026-10-10 | [Setup](../2026-10-10_subscription-agents-setup_note.md) | Apps Script under version control, naming, skills, prompts, repository layout |
| 2026-10-13 | [ClickUp eligible-row batching](../2026-10-13_clickup-eligible-batching_note.md) | Which Pipeline rows the sync processes, and in what order |
| 2026-10-17 | [Claude skills and connectors on claude.ai](../2026-10-17_claude-skills-and-connectors-on-claude-ai_note.md) | Why Claude uses claude.ai skills and connectors instead of plugins; the skill zip build |
| 2026-10-19 | [Pipeline Locations tab](../2026-10-19_pipeline-locations-tab_note.md) | Agent Location Directory Doc replaced by a sheet tab; v1.2 folder provisioning dropped |
| 2026-10-19 | [Folders, skills and Apps Script](../2026-10-19_folders-skills-and-apps-script_note.md) | Folder-only Locations, Domains tab, guide-free skills, bound decisions and Locations scripts, standalone ClickUp Sync |
| 2026-10-22 | [Completed status and ClickUp comments](../2026-10-22_completed-and-clickup-comments_note.md) | Final status without ClickUp closure, comment preview and workspace links |
| 2026-10-29 | [ClickUp shared tasks and onChange](../2026-10-29_clickup-shared-tasks-and-onchange_note.md) | Several items per ClickUp task, first-sync intro, Pipeline onChange trigger and lock |
| 2026-10-29 | [Implementation route](../2026-10-29_implementation-route_note.md) | Type chooses the route; Feature/Enhancement/Refactor/Fix plan at Stage 1 and implement at Stage 3, In progress, Completed or Implementation question (HOR-12 a) |
| 2026-10-29 | [Web workspace scale and usability](../2026-10-29_web-workspace-scale-and-ux_note.md) | Light lists with details on open, a 60-second list cache, embedded first list, hash navigation, search, chips, sort and paging (HOR-12 c) |
| 2026-10-30 | [Web workspace Triage board](../2026-10-30_web-workspace-triage-board_note.md) | Dark top bar, decisions inbox with reading pane, Pipeline board by workflow column, Build/Investigate Type filter (HOR-12 c, item 52) |
| 2026-11-03 | [Web item quick edit](../2026-11-03_web-item-quick-edit_note.md) | Numbered steps kept with their marker, Agent and domain quick edit on the item page, Domain and Entity validation (HOR-15, item 65) |
| 2026-11-02 | [Drive-first agent documents](../2026-11-02_drive-first-agent-documents_note.md) | Every deliverable in Drive with the template the agent chooses; repo docs only where a repository keeps its own, on the item's branch; ClickUp sync accepts Drive links only |
| 2026-11-03 | [Stage 4 items end Completed](../2026-11-03_stage-4-completed_note.md) | Synthesis saved means Completed at Stage 4; a proposed Specialist deliverable decision stays open to keep or reopen the item (HOR-14, item 67, Decision 15) |
| 2026-11-04 | [Drive-only Research Links](../2026-11-04_drive-only-research-links_note.md) | Decision Register Research Links holds Drive files only; `check_register_write` refuses other links; Decisions 13 and 14 relinked to Drive documents (HOR-9, item 68) |
| 2026-11-04 | [Pages tab for published pages](../2026-11-04_pages-tab_note.md) | Document Index Pages tab lists every Cloudflare page; the publishing skill adds the row after a verified publish; backfill of items 39 and 45 (item 70, HOR-9) |
| 2026-11-04 | [Stage 1 document and Implementation report](../2026-11-04_stage-1-document-and-implementation-report_note.md) | Every route writes a Stage 1 Drive document plus Steps rows; the implementation route writes an Implementation report and a Stage 4 page and ends Completed at Stage 4; Graph Inclusion stays the founder's (item 69, HOR-9) |
| 2026-11-04 | [Stage 4 HTML out of the Document Index](../2026-11-04_stage-4-html-out-of-document-index_note.md) | Stage 4 HTML stays in Drive with no Document Index row; the Pages tab's Document ID is the source document; Documents 24, 33, 40 and 45 removed; Implementation report metadata as a table (item 71, HOR-9) |
| 2026-11-04 | [Hermes supervisor and Agent types](../2026-11-04_hermes-supervisor-and-agent-types_note.md) | Hermes Coordinator dispatch/status, Operator item mode and Explorer code-task chaining; Hermes and ChatGPT Work become enforced Agent types; bootstrap installs a clean harness-specific supervisor (item 72) |
| 2026-12-30 | [Cloud dispatch, one item at a time](../2026-12-30_cloud-one-by-one-dispatch_note.md) | Sessions where they can be started; otherwise one supervisor runs Cloud items in turn with subagents for specialists; what the Claude cloud check found |
| 2026-12-30 | [Artifacts and the usual folders](../2026-12-30_artifacts-and-folder-set_note.md) | Documents and artifacts told apart; Pages becomes Artifacts with a Type column; a ready-made folder set for new domains and entities |
| 2026-12-30 | [Shared sign-in page](../2026-12-30_shared-sign-in-page_note.md) | One consent page in the site's style for the gateway and document graph, with proper pages for expired and refused sign-ins |
| 2026-12-30 | [Records removed, and pages open with their last data](../2026-12-30_remove-records-and-page-cache_note.md) | Documents grouped by work, the older-version warning on the Overview, and showing each page's last data while it refreshes |
| 2026-12-30 | [Data skills and digest template](../2026-12-30_data-skills-and-digest-template_note.md) | Data analyst and data scientist specialists, notebooks in Drive with a findings document, and a fixed digest template |
| 2026-12-30 | [ChatGPT agent name](../2026-12-30_chatgpt-agent-name_note.md) | Agent type ChatGPT Work becomes ChatGPT, with no alias; the order for moving a workspace over |

## MCP gateway

| Date | Note | Covers |
|------|------|--------|
| 2026-10-11 | [Gateway and shared runtime](../2026-10-11_mcp-gateway-and-shared-runtime_note.md) | One gateway, Neon quota ledger, shared runtime, logging and errors |
| 2026-10-11 | [Supabase TLS](../2026-10-11_gateway-supabase-tls_note.md) | The official public CA, packaged in the image |
| 2026-10-12 | [Provider scope](../2026-10-12_gateway-provider-scope_note.md) | Alexandria and extraction added, GitHub and Google removed, public HTTPS scraping |
| 2026-10-13 | [Shared policy and budgets](../2026-10-13_gateway-shared-policy-and-budgets_note.md) | No assignments, Audience sign-in, baked policy, daily and monthly caps |
| 2026-11-04 | [Multi-page Pages publishing](../2026-11-04_multipage-pages-publishing_note.md) | Extra HTML, JS and JSON files, page-named branches, Access unchanged |

## Document graph

| Date | Note | Covers |
|------|------|--------|
| 2026-08-06 | [First version](../2026-08-06_document-graph-v1_note.md) | Server, embeddings, auto-linking, embedding sweep, near-duplicate threshold |
| 2026-10-13 | [Workspaces, sign-in and sync](../2026-10-13_document-graph-workspaces-signin-and-sync_note.md) | Workspaces, shared sign-in, the Document Index sync job |
| 2026-10-14 | [Passage search](../2026-10-14_document-graph-passage-search_note.md) | Section-by-section search with matching passages |
| 2026-10-29 | [Register ID allocator](../2026-10-29_register-id-allocator_note.md) | Atomic Decision/Document IDs, ownership check before register writes, rows found by ID (HOR-6) |
| 2026-10-29 | [Text-based agent documents](../2026-10-29_text-based-agent-documents_note.md) | No images in agent Docs, visuals in Stage 4 synthesis, TA ratings table replaces quadrant (HOR-11 rejected) |
| 2026-10-29 | [Structured decisions and revise](../2026-10-29_structured-decisions-and-revise_note.md) | Options and Steps tabs, option cards on the decision page, revising a decided decision (HOR-8 A+B) |
| 2026-10-29 | [Document graph view and daily sync (plan)](../2026-10-29_document-graph-visual-view_note.md) | Graph links tab from the sync job, read-only Cytoscape.js Graph view, daily Graph sync schedule (HOR-8 D, Decision 9; not yet implemented) |

## Cloud, data and local infrastructure

| Date | Note | Covers |
|------|------|--------|
| 2026-10-11 | [Cloud Run deployment and OAuth](../2026-10-11_cloud-run-deployment-and-oauth_note.md) | Region, first deployment, Google-backed MCP sign-in, consent fix |
| 2026-10-12 | [Release pipeline and access](../2026-10-12_release-pipeline-and-access_note.md) | Cloud Build gates, image retention, deployer impersonation, free-tier builds |
| 2026-10-12 | [Local Compose projects](../2026-10-12_local-compose-projects_note.md) | Three independent Docker projects, localhost ports |
| 2026-10-13 | [Psycopg 3 and round trips](../2026-10-13_psycopg3-and-database-round-trips_note.md) | One driver, token cache, login defaults, single-trip queries |
| 2026-12-07 | [Agents page and local runner pairing](../2026-12-07_agents-page-and-local-runner-pairing_note.md) | One-time connection codes, per-computer tokens, saved agent paths, run check-ins |
| 2026-12-08 | [Computers and MCP pages](../2026-12-08_computers-and-mcp-pages_note.md) | Agents page renamed, MCP service checks, emailed access requests, runner graph sign-in |
| 2026-12-08 | [Starter pack](../2026-12-08_starter-pack_note.md) | Clean starter registers and templates, Start here doc, Set up page that copies them and sets dropdowns |
| 2026-12-08 | [Guide, Set up and folder panel](../2026-12-08_guide-setup-and-folder-panel_note.md) | Two-phase Set up with sharing check and skills step, folders created from the Folders page, Guide with a topic panel |
| 2026-12-08 | [Knowledge sync and entity map](../2026-12-08_knowledge-sync-and-entity-map_note.md) | Sync view with include/skip, Sync now and Load relationships through the paired computer, entity map |
| 2026-12-08 | [Superseding and dependencies](../2026-12-08_superseding-and-dependencies_note.md) | Depends on gates runs until items are Completed; Based on and Change note on the Document Index; search marks replaced versions; Records flags older sources |
| 2026-12-09 | [Hermes in the workspace](../2026-12-09_hermes-in-the-workspace_note.md) | Hermes row and agent checks panel on Computers, Check now, Hermes runs through Coordinator, Composio URLs in .env |
| 2026-12-10 | [Goal link](../2026-12-10_goal-link_note.md) | ClickUp Pipeline URL renamed Goal link (and Related goal link); ClickUp Sync is the founder's personal add-on; duplicate Pipeline ID warning |
| 2026-12-10 | [Goals page and proposals](../2026-12-10_goals-page-and-proposals_note.md) | Goals page with Goals and Proposals sub-pages; proposal register IDs; Proposals and Goals tabs; horology-strategist; watchers with a goal and a proposal cap |
| 2026-12-10 | [Goals activity and trace](../2026-12-10_goals-activity-and-trace_note.md) | One Goals page with Goals, Proposals and Activity; Pipeline filter panels; Done and Not done goals; scheduled agents and reports from sheets; goal trace lanes; goals in Knowledge |
| 2026-12-23 | [Landing page](../2026-12-23_landing-page_note.md) | Workspace stays on Apps Script; static landing page in `site/` on Cloudflare Pages; the built workspace is the demo |
| 2026-12-23 | [Vite site](../2026-12-23_vite-site_note.md) | Landing page and demo built by Vite from `frontend/`; `site/` removed; Apps Script bundle unchanged |
| 2026-12-23 | [Site bridge](../2026-12-23_site-bridge_note.md) | One *Anyone* deployment with an owner-only `doGet`; script sign-in with a 12-hour session; 48-function allowlist; `/app/` and Connect screen; runner unchanged |
| 2026-12-23 | [Site size](../2026-12-23_site-size_note.md) | Phosphor icons generated from SVGs for the icons used; workspace pages and sample data load on demand; per-page gzip budget in `npm run ci`; `/app/` 88 kB |
| 2026-12-23 | [Workers site](../2026-12-23_workers-site_note.md) | Static-assets Worker `horology` built by Workers Builds (`npm run ci`); CSP and other headers in `_headers`; bridge trusts the workers.dev address |
| 2026-12-25 | [Your own MCP services, and no built-in identifiers](../2026-12-25_own-services-and-identifiers_note.md) | Share for me and access requests removed, local first, optional gateway, live identifiers taken out of the app, skills and runner |
| 2026-12-26 | [Pages in the browser](../2026-12-26_pages-in-the-browser_note.md) | One script function sends Sheet rows (`getRows`); Pipeline, Goals, Activity, Knowledge, entity map, Folders and Pages are worked out in the browser; writes and their rules stay in the script |
| 2026-12-26 | [Simpler local install](../2026-12-26_simpler-local-install_note.md) | Neon instead of local Postgres; images built from the repo; `setup` and `stop` only; no local Drive sync (`needs_cloud`); Guide removed, Set up is one checklist |
| 2026-12-25 | [Local install command](../2026-12-25_local-install-command_note.md) | `./horology setup`; local Postgres with pgvector; passwords only in `ops/local/.env`; optional OpenRouter key; images on GHCR with a local build fallback; Drive sync next |
| 2026-12-23 | [Retire the script page](../2026-12-23_retire-script-page_note.md) | `doGet` serves sign-in or an Open Horology link to the site; `Workspace.html`, `build.mjs` and `google.script.run` removed; site navigation uses `pushState` |
| 2026-12-23 | [Setup and updates](../2026-12-23_setup-and-updates_note.md) | One release number checked by the site; `npm run setup` and `npm run update` wrap clasp and keep one deployment; Set up page Sheet check adds missing tabs and columns |
| 2026-12-23 | [Site content](../2026-12-23_site-content_note.md) | Blog of how-it-works and setup posts (runbooks stay on GitHub); top bar Blog, Demo, GitHub icon; full-width landing with nine stacking sections; privacy page; plain HTML |
| 2026-12-24 | [Landing page](../2026-12-24_landing-page_note.md) | Picture-led landing page in `index.html`, `home.css` and `public/home.js`; one 1.6 second tick that stops for reduced motion; plain footer with a Demo link |
| 2026-12-28 | [Two-part setup](../2026-12-28_two-part-setup_note.md) | Workspace in the browser first, agent second; the starter carries its script; Create my workspace is step 1 of Set up; `./horology database` and `check`; dates follow the Pipeline's time zone; Windows |
| 2026-12-28 | [Custom MCP services](../2026-12-28_custom-mcp-services_note.md) | The document graph is the only built-in entry on the MCP page; each owner lists their own services, the gateway included; no tokens stored |
| 2026-12-28 | [Landing page redesign](../2026-12-28_landing-page-redesign_note.md) | Same opening and window; story on two cards, eight coloured cards answered from a typed search, features beside the statuses; no clock designs; one top bar for the whole site |
| 2026-12-28 | [Optional gateway and Cloudflare Pages guides](../2026-12-28_cloudflare-pages-guide_note.md) | Each owner runs their own gateway in their Google Cloud, and private pages build on it; the Cloudflare account is now a setting; watchers search with the gateway first; Supabase tools removed |
| 2026-12-28 | [Team hosting, a new README and "user"](../2026-12-28_team-hosting-and-docs_note.md) | One person can host for a trusted team, with a workspace each; no shared Pipeline yet; README rewritten; "user" replaces "founder" |
| 2026-12-29 | [One design for the workspace lists](../2026-12-29_workspace-lists-redesign_note.md) | Grouped lists with headings in each group; Status, Agent and Agent status change from the list; records link to each other; numbers in a pop-up; script release 3 |
