# Set up Horology

How to give a new person or business their own Horology workspace: their own registers, folders and scripts, with Claude or Codex agents working in it. It takes about an hour. New to Horology? Read [How Horology works](how-horology-works.md) first, and [the skills](skills.md) for what you can ask the agents; the technical detail is in the [architecture overview](https://github.com/Welladino/Horology/blob/main/docs/architecture/overview.md).

```mermaid
flowchart TB
  subgraph g1["In Google Drive and Sheets"]
    s1["<b>1. Copy the Pipeline</b><br/>and deploy its workspace"]
    s2["<b>2. Copy the rest</b><br/>The Set up page copies the other registers<br/>and templates and links them"]
    s3["<b>3. Describe your folders</b><br/>Create Drive folders, one Locations row each,<br/>mark Agent reference and Agent output"]
  end
  subgraph g2["In the Pipeline workbook"]
    s4["<b>4. Turn on the triggers</b><br/>Run installTriggers once"]
  end
  subgraph g3["With the Horology operator and your AI tools"]
    s5["<b>5. Get access</b><br/>Operator adds you, your workspace<br/>and your register IDs"]
    s6["<b>6. Install the skills and connectors</b><br/>Claude: skill zips and two connectors<br/>Codex: four plugins"]
  end
  s7["<b>7. Run your first item</b><br/>Capture it, set Ready,<br/>ask the supervisor to run it"]
  s9["<b>8. Optional: watchers</b><br/>Scheduled agents that check something<br/>regularly and write a report"]
  s1 --> s2 --> s3 --> s4 --> s5 --> s6 --> s7
  s7 -.-> s9
```


To have Claude Code or Codex do this for you, give it the starter prompt from the site's setup page; it follows [agent setup](agent_setup.md).

## Quick route: one command

With Docker running, Python 3 installed, and the Pipeline copied (items 1 to 3 of [step 1](#1-copy-the-pipeline-and-open-your-workspace)):

```bash
git clone https://github.com/Welladino/Horology.git
cd Horology
./horology setup
```

It starts your database and document graph on this computer, connects Claude Code and Codex, installs the skills and deploys your workspace script. It asks when you need to sign in or choose something. Run it again at any time to carry on. Start a new Claude Code or Codex session afterwards to use the skills.

**Expected result:** each step shows as done, or as waiting with what to do next. `./horology status` shows it again.

It replaces the terminal work in step 1, and most of steps 5 and 6. You still do these yourself: allow access and open the workspace (items 5 and 6 of step 1), steps 2 to 4, save the address on the MCP page, and connect Google Drive and Sheets in your AI tool. The document sync also needs its own Google sign-in, which the command doesn't set up yet.

Options, updates, backups and removal: [install and run Horology on your computer](local_install.md).

## Manual route

The rest of this page does each part by hand. Use it for the steps above, for services in your own cloud, or when the command can't do something.

## What you need

- A Google account with Drive and Sheets, and a Drive folder (a shared drive works best) to hold the workspace.
- A Claude subscription (Claude Code or claude.ai), a Codex subscription, or both.
- Docker, to run the document graph on your computer.
- Python 3, for the command's skills step.
- Node.js 22 and Git on your computer, to install and update your workspace's script. The commands below install clasp 3.4.1 inside the repository; you don't install it separately.

## 1. Copy the Pipeline and open your workspace

The operator shares a **Starter Pack** folder with you (ask for its link). It has a **Start here** document, `01_Registers` with the four registers and `02_Templates` with the document templates. You copy only the Pipeline yourself. The workspace copies the rest in step 2. Do not copy another person's live workspace: its rows, links, scripts and sharing settings are private configuration.

| File | What it is |
|---|---|
| Horology — Pipeline (starter) | Work items (Master), with the Locations, Domains, Templates, Registers and Read Me tabs |
| Horology — Decision Register (starter) | Founder decisions, one row per review round |
| Horology — Document Index (starter) | Every document, by Pipeline ID, with entity types for the document graph |
| Horology — Agent Register (starter) | Watchers (scheduled agents and their prompts) and MCP access |
| Research, Direction, Plan, Decision fields, Technical Assessment, Implementation report — Template | The document templates agents copy |

The registers start empty. Decision and Document IDs start at 1, and the Pipeline's first item is ID 1. The Pipeline's Locations tab holds three example domains so you can see how rows fit together: `Software (Example)` with the product `My app (Example)`, `E-commerce (Example)` with the shop `My shop (Example)`, and `Newsletter (Example)` with no businesses, its folders straight under the root. The dropdowns offer only these until step 3.

1. Open the Pipeline from the pack and choose **File → Make a copy**, in the browser. Keep the name for now: the workspace drops "(starter)" in step 2.
2. In your copy, choose **Extensions → Apps Script → Project Settings** (the gear) and copy the **Script ID**.
3. Turn on the Apps Script API for your account at [script.google.com/home/usersettings](https://script.google.com/home/usersettings). clasp needs it to send the code.
4. On your computer, get the code, sign clasp in to the Google account that owns the copy, and run setup:

   ```sh
   git clone https://github.com/Welladino/Horology.git
   cd Horology/google_appscript/pipeline-decisions
   npm install
   npx clasp login
   npm run setup
   ```

   Paste the Script ID when asked (or pass it: `npm run setup -- --script-id YOUR_SCRIPT_ID`). Setup connects this folder to your script (`.clasp.json`), runs the tests, sends the code, and creates the web app deployment: it runs as you, and **Anyone** can reach its address, which only answers you (see [site bridge](../subscription-agents/site_bridge.md)). It saves the deployment ID in `.horology.json`. Both files stay on your computer; Git ignores them.
5. Setup prints your web app address and the editor link. In the editor, choose `checkBridgeAccount` in the function list and **Run**, and allow the access Google asks for. Then run `installTriggers` (step 4 below explains what it does).
6. Reload the Pipeline and choose **Extensions → Horology → Open Horology workspace**. This records which workbook the script belongs to. Its button opens the workspace on the Horology site, where you sign in once with Google.

**Expected result:** the workspace opens on the Pipeline page. **Set up**, at the top right of every page, opens an overview of the remaining steps and shows how many of the four required ones are done. **Guide**, beside it, explains each page.

**If setup stops:**

- *Turn on the Apps Script API*: do step 3, wait a minute, run `npm run setup` again.
- *clasp is not signed in*: run `npx clasp login` with the account that owns the copy.
- *already connected to script …*: this folder points at another script. Run `npm run setup -- --script-id YOUR_SCRIPT_ID --force` to switch.
- *The tests failed*: nothing was sent. Run `git pull` and try again; if they still fail, report it.

Running `npm run setup` again is safe: it reuses the deployment it made instead of creating a second one.

## Updating to a new release

The site names your script's release. When it is one release behind, a banner at the top of the workspace says so; when it is older, the site shows the update steps instead of the workspace. What changed is in [RELEASES.md](../../../RELEASES.md).

```sh
cd Horology
git pull
cd google_appscript/pipeline-decisions
npm install
npm run update
```

`npm run update` runs the tests, sends the code and moves your existing deployment to it, so the address and your signed-in site stay the same. Then open **Set up → Check Sheets** in the workspace: if the release needs a tab or column your Sheets don't have, **Add missing** adds them at the end. It never moves, renames or deletes anything.

If it says clasp did not push because the script's settings differ (for example after changing access in Apps Script's **Deploy** dialog), run `npm run update -- --force` to replace them with the repository's. If the script has more than one deployment, it lists them; choose yours with `npm run update -- --deployment DEPLOYMENT_ID`.

## 2. Copy the other registers and templates

```mermaid
flowchart LR
  subgraph wb["Pipeline workbook"]
    master["<b>Master</b><br/>One row per work item"]
    locations["<b>Locations</b><br/>Your folders: Domain, Entity, Kind,<br/>Parent, Name, Type, Location"]
    domains["<b>Domains</b><br/>Built from Locations:<br/>domains and their entities"]
    templates["<b>Templates</b><br/>Template links and when to use each"]
    registers["<b>Registers</b><br/>Links to the other registers"]
    locations -- "formula" --> domains
  end
  dr[("<b>Decision Register</b>")]
  di[("<b>Document Index</b>")]
  ar[("<b>Agent Register</b>")]
  registers --> dr
  registers --> di
  registers --> ar
  workspace["<b>Horology web workspace</b><br/>Decisions, Pipeline items,<br/>folders and Drive check"]
  workspace -. "reads the link" .-> registers
  workspace -- "applies decisions and adds items" --> master
  workspace -- "updates Name and Parent" --> locations
  agents["<b>Agents</b><br/>Read Domains, Locations and Templates;<br/>save to Agent output folders"]
  agents --> domains
  agents --> locations
  agents --> templates
```

Your Pipeline's **Registers** and **Templates** tabs still point at the starter files. On the **Set up** page, step 1 lists each file as *Your copy* or *Starter file*. Enter a folder name and select **Copy to my Drive**. It:
- creates that folder in My Drive, with `01_Registers` and `02_Templates` inside;
- copies each starter file into it without "(starter)" in the name, and points its row at the copy;
- points the Pipeline row at your own Pipeline and drops "(starter)" from its name.

Files you already own are left alone, so running it again only copies what is left. A row with no link, or a file you can't open, is reported and skipped. Move your Pipeline into the new folder yourself if you like: the script can only create and copy files, not move ones it didn't make.

To do it by hand instead, copy each file with **File → Make a copy** and paste its link into the matching Location cell. Keep one row per register; the scripts find them by name. The **Read Me** tab has the rules for every column. Later, the `horology-template` skill writes new templates and offers to add their rows to Templates.

## 3. Add your domains and folders

```mermaid
flowchart TB
  root["<b>02_Example</b><br/>Root folder · Hub"]
  strat["<b>01_Strategy</b><br/>Subfolder · Agent output<br/>agents save direction and plans"]
  research["<b>02_Research</b><br/>Subfolder · Agent output<br/>agents save research"]
  brand["<b>03_Brand_and_Identity</b><br/>Subfolder · Agent reference<br/>your material, read for context"]
  root --> strat
  root --> research
  root --> brand
  shop["<b>04_Shop</b><br/>Root folder · Hub<br/>a domain with entities"]
  entity["<b>01_Caps</b><br/>Entity folder · Node<br/>one business"]
  estrat["<b>01_Strategy</b><br/>Subfolder · Agent output"]
  ebrand["<b>02_Brand</b><br/>Subfolder · Agent reference"]
  shop --> entity --> estrat
  entity --> ebrand
  classDef output fill:#e8f0fe,stroke:#1a73e8,color:#174ea6
  classDef input fill:#e6f4ea,stroke:#137333,color:#137333
  classDef struct fill:#f1f3f4,stroke:#80868b,color:#202124
  class strat,research,estrat output
  class brand,ebrand input
  class root,shop,entity struct
```

Each domain (a business, product or area of work) gets a root folder; agents save into its Agent output folders and read its Agent reference folders. A domain that holds several businesses gets an entity folder per business, with the subfolders inside each.

The starter Pipeline comes with three example domains in **Locations**: Software (Example), E-commerce (Example) and Newsletter (Example). They show the shape and have no folder links.

1. Open **Folders** (menu → Folders, or **Open Folders** on step 2 of the Set up page) and select **New folder**.
2. In the first row, leave **Parent folder** as *None, this is a new domain*, give it a name and leave **Drive link** empty. Its type is always **Hub**.
3. Select **Add another folder** for each folder inside it. A new folder goes inside the one above when that one holds folders; change **Parent folder** to put it elsewhere. To make an entity (a business, product or client inside the domain), put a folder straight inside the domain and type its name in **Entity**; that folder becomes the entity's folder, with type Node. Folders inside it carry the entity automatically and pick a **Type**: **Agent output** (agents save here), **Agent reference** (your material, read for context), **Node** (holds other folders) or **Others** (agents leave it alone). Once a domain has entities, its folders go inside one of them. The line under each folder explains the type and shows its Locations row. Add a short **Purpose** if the name doesn't say what goes there. Names get a number prefix such as `01_Research`.
4. To use a folder you already have in Drive, paste its link in that row's **Drive link**. Nothing is created; the row is added with the folder's Drive name. Horology can't create folders inside a folder it didn't make, so rows inside a linked folder need links too.
5. Select **Add folders**. Rows are added one at a time, parents first: new domains go inside the Horology folder that **Copy to my Drive** made, each Locations row is added, and the Domain and Entity dropdowns of the Pipeline, Decision Register and Document Index tables are updated. Each row shows **Added** with an Open link, **Failed** with the reason, or **Skipped** when the row it goes inside wasn't added. Fix any failed rows and select **Try again**; added rows are not repeated. Up to 25 rows at a time.
6. On step 2 of the **Set up** page, select **Remove them** to delete the example rows once your own domains are in. It deletes only example rows that have no folder link.
7. In the Document Index, set the **Workspace** dropdown to your workspace's name (the `DOCUMENT_GRAPH_WORKSPACE` value you choose in step 5) by hand.

Horology can only create folders inside folders it made itself, because the script's Drive access (`drive.file`) is limited to its own files. For a folder made elsewhere, create the subfolder in Drive and add it with **Use a folder I already have**. Nothing here deletes or moves a folder. You can also add a row to **Locations** by hand:

| Column | What to put |
|---|---|
| Domain | The domain's name, the same on every row of that domain |
| Entity | The business's name, only on rows inside an entity folder |
| Kind | Root folder, Entity folder or Subfolder |
| Parent | The Name of the folder it's in. Blank for a Root folder |
| Name | The folder's name in Drive |
| Type | **Hub** for a domain's root folder, **Node** for a folder that only holds other folders (including an entity folder), **Agent reference** for your material agents should read, **Agent output** for where agents save, **Others** for anything agents should leave alone (registers, archives) |
| Location | The folder's Drive link |
| Purpose | Optional: what goes there, when the name doesn't say |

After editing Locations by hand, step 2 of the Set up page shows when the dropdowns no longer match. Select **Update them** there. A row without a link shows on the Folders page, where you can paste it. The **Domains** tab fills itself from your Root and Entity folder rows, and agents treat it as the list of valid domains.

Once the skills are installed (step 6), you can do this by asking instead: "add a domain for our new product" runs `horology-workspace-setup`, which shows the folder tree, creates the folders after your yes and adds their rows.

Red rows are duplicates, orange rows break the folder structure (a missing parent, or a subfolder sitting directly under a root that has entities), and yellow cells are missing a link.

## 4. Turn on the triggers

1. If you didn't during step 1, open your Pipeline's Apps Script editor (**Extensions → Apps Script**), run `installTriggers` once and approve access. Decisions entered directly in the register then move their Pipeline items within 10 minutes or after an edit.
2. Open **Folders** in the workspace to browse Locations. Press **Check Drive & update Locations** when you want to reconcile Name and Parent cells with Drive.
3. Use **New item** on the Pipeline page to capture new work.

## 5. Run your MCP services

Agents reach two MCP services, and you run your own copies:

| Service | Needed | What it does |
| --- | --- | --- |
| Document graph | Yes, for Pipeline runs | Claims and records each run, and finds what has been researched and decided |
| Gateway | No, add it when you want it | Capped web search and page reading, and publishing private pages |

Start on your own computer. Agents on that computer (Claude Code, Codex and Hermes) can use the services straight away. Agents in the cloud can't reach your computer; move the services to [your own Google Cloud](../gcp/mcp_deployment.md) if you need that later.

1. Start the document graph with `./horology setup --only check,env,services` ([details](local_install.md)), or by hand with your own database: [document graph server](../mcp/document_graph_server.md). It listens on `http://127.0.0.1:8765/mcp`, only on your computer, and has no sign-in. Never open the port to your network.
2. Open the workspace's **MCP** page. On Document graph, select **Use http://127.0.0.1:8765/mcp**. For a service in your cloud, paste its `https://…/mcp` address and select **Save**.
3. Copy the Claude Code or Codex command the page shows and run it in Terminal.
4. Run the sync once: [running the sync job locally](../mcp/document_graph_server.md#running-the-sync-job-locally). On your computer it reads your sheets with your own Google sign-in, so you share nothing. In your cloud it uses your own service account, and you share the files with that: [add a workspace](../gcp/mcp_deployment.md#add-a-workspace).
5. Optional: [the gateway](../mcp/gateway_server.md), at `http://127.0.0.1:8767/mcp`.

Expected result: the MCP page shows the document graph as **On your computer**, and step 4 of the Set up page is done. A service in your cloud shows **Online** or **Offline**. Google can't reach your computer, so the page can't check a local service itself; a connected computer reports whether it reaches the document graph.

To stop the services, run `./horology stop`. If you started one by hand, run `docker compose … down` with the same files. To remove an address, clear it on the MCP page and select **Save**.

## 6. Install the skills and connectors

Step 3 of the **Set up** page lists these steps for Claude and Codex. Horology can't see inside either app, so select **I've installed them** there when you're done.

- **Claude:** add the two connectors and upload the skill zips: [Claude skills and connectors](../subscription-agents/claude_skills.md).
- **Codex:** install the four plugins: [Codex plugins and connections](../subscription-agents/codex_setup.md).
- Both: connect Google Drive and Sheets in the platform's own connector settings.

The skills carry no workbook links. An agent uses the Pipeline link you give it, or finds `Horology — Pipeline` in your connected Drive, and follows its Registers tab from there.

## 7. Run your first item

1. Open **Extensions → Horology — Pipeline decisions → Open Horology workspace**, then **Add Pipeline item**. Give it a Title and a Domain, write the question in **Next step / Research question**, choose Claude Code, Codex, ChatGPT Work or Hermes as **Agent type**, and set **Agent status** to **Ready**, then **Add item**. ChatGPT Work requires Cloud and Hermes requires Local. The form fills the ID, dates, Status (Inbox) and Stage (Stage 1 for a Ready item). You can also type the row into Master yourself, or ask an agent: "capture this idea in the Pipeline".
2. Ask the matching Claude Code, Codex or Hermes supervisor to "run the Ready items". ChatGPT Work is started by Codex. The item-mode worker claims the item, runs the specialists and saves their documents in your Agent output folders.
3. When the item reaches **Awaiting decision**, read the documents, then record your decision in the Decision Register (accepted, rework with instructions, parked or rejected). The script applies it.

Ask the supervisor "what's happening?" at any point. For a vague item, set Agent status to **Plan** first and the planner turns it into a sharper question or steps.

## 8. Optional: set up a watcher or other scheduled agents

A watcher is a scheduled agent that checks something regularly, such as competitor launches, campaigns or prices, and writes a dated report of what's new. Ask in Claude Code or Codex, e.g. "watch what our competitors launch every week". The `horology-watcher-setup` skill asks what to watch, which Agent reference folders to read, where to report, which connectors to allow and when to run. It shows the prompt and schedule before doing anything, then creates a Claude routine (runs in the cloud, at most hourly) or a Codex scheduled task, and records it on the **Watchers** tab of your Agent Register. Watchers report and may suggest follow-up work on the Pipeline's Proposals tab; they never act on what they find. A watcher can serve one goal (give it the goal's link) or watch a wider topic (leave the goal blank).

The same skill schedules the other agents that suit a timer, each marked by its **Type** on the Watchers tab: the **Digest** (daily report card), the **Planner** (scopes rows set to Plan), the **Strategy** run (proposes work for your goals; see Goals below), a periodic **Security review** of a repository, and the **Graph sync**. Ask, for example, "run the digest every weekday at 8". More: [the skills](skills.md#running-the-work-workflow-skills).

## Goals

Keep goals in the tool you already use (ClickUp, Notion, a Doc). Put a goal's link in the **Goal link** column of each Pipeline item that serves it; the item page shows it as a link, and agents read the goal through their own connector for that tool. Horology doesn't store or change goals.

The workspace's **Goals** page lists each goal with its items and progress. **Trace** shows the goal's proposals, items, decisions and documents in lanes, and **Open ↗** opens the goal in its own tool. When every item for a goal is finished, the goal shows as **Done**; closing it in its own tool is up to you. The **Activity** card lists your scheduled agents from the Agent Register's Watchers tab, with their newest reports. It needs an **Agent Register** row on the Pipeline's Registers tab. To have agents suggest the work that's missing, schedule the strategist ("review my goals every Monday at 9", Type **Strategy**) or ask once: "use horology-strategist to review my goals". It adds proposals to the Pipeline's **Proposals** tab; approve, edit or reject them on the Goals page. An approved Gap or New item becomes an Inbox item linked to its goal; nothing else changes until you approve.

The Pipeline needs the **Proposals** and **Goals** tabs for this. The starter Pipeline has them; in an older workbook, **Set up → Check Sheets → Add missing** adds them.

ClickUp Sync, which posts status and milestone comments back to linked ClickUp tasks, is the founder's personal integration and isn't part of this setup. It's documented in [Apps Script runbook → ClickUp Sync](../subscription-agents/clasp.md#clickup-sync).

## Checklist

- [ ] Pipeline copied, `npm run setup` finished, `checkBridgeAccount` and `installTriggers` run, workspace opens
- [ ] Set up page: registers and templates copied and linked (the top-bar button shows how many of the four required steps are done)
- [ ] Folders page: your domains and folders added; Set up page: example rows removed, every folder linked
- [ ] Set up page: skills marked installed
- [ ] Locations has no red or orange rows
- [ ] Decision triggers installed; folder check runs clean
- [ ] Document graph running, its address saved on the MCP page and its sync run once
- [ ] Skills and connectors installed; Drive and Sheets connected
- [ ] First item run and decided
- [ ] Optional: a first watcher, or the digest, scheduled and its first run checked
