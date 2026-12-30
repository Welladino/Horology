# Set up Horology

How to get your own Horology workspace: your own registers, folders and script, with Claude or Codex agents working in it. Getting your workspace happens in the browser and takes about 10 minutes. Connecting your agent happens on your computer and takes about 30.

The [setup page on the site](https://horology.horology-1e6.workers.dev/setup/) shows the same steps with drawings, and is the easiest way through. When you connect your agent, it follows [agent setup](agent_setup.md). This runbook has the detail, the by-hand options and the recovery steps. New to Horology? Read [How Horology works](how-horology-works.md) first, and [the skills](skills.md) for what you can ask the agents; the technical detail is in the [architecture overview](https://github.com/Welladino/Horology/blob/main/docs/architecture/overview.md).

```mermaid
flowchart TB
  subgraph g1["Get your workspace, in the browser"]
    s1["<b>1. Copy and publish the Pipeline</b><br/>The copy brings its script.<br/>Deploy it, allow access, sign in"]
    s2["<b>2. Create my workspace</b><br/>Copies the registers and templates,<br/>links them, turns on the triggers"]
    s3["<b>3. Add your folders</b><br/>One domain per area of work"]
  end
  subgraph g2["Connect your agent, on your computer"]
    s5["<b>4. Document graph and skills</b><br/>./horology database, then ./horology setup"]
    s6["<b>5. Connect Google</b><br/>Drive and Sheets in Claude or Codex"]
  end
  s7["<b>6. Run your first item</b><br/>Choose an agent type, set Ready,<br/>ask the supervisor to run it"]
  s9["<b>7. Optional: watchers</b><br/>Scheduled agents that check something<br/>regularly and write a report"]
  s1 --> s2 --> s3 --> s5 --> s6 --> s7
  s7 -.-> s9
```

## What you need

- A Google account. Use a browser window signed in to only that account, because Google's script pages often open the wrong one of two.
- A Mac or Windows computer with Claude Code, Codex or both, to connect your agent.
- Git, Node.js 22 or later, Python 3 and Docker Desktop. `./horology check` shows which are missing.
- A free [Neon](https://console.neon.tech) account, for the document graph's database.

## 1. Copy the Pipeline and publish its script

You copy one Sheet, the starter Pipeline. Its script comes with it, and creates the rest in step 2. Do not copy another person's live workspace: its rows, links and sharing settings are private configuration.

| Starter file | What it is |
|---|---|
| Horology — Pipeline (starter) | Work items (Master), with the Locations, Domains, Templates, Registers and Read Me tabs |
| Horology — Decision Register (starter) | User decisions, one row per review round |
| Horology — Document Index (starter) | Every document, by Pipeline ID, with entity types for the document graph |
| Horology — Agent Register (starter) | Watchers (scheduled agents and their prompts) and MCP access |
| Research, Direction, Plan, Decision fields, Technical Assessment, Implementation report, Digest, Analysis — Template | The document templates agents copy |

The registers start empty. Decision and Document IDs start at 1, and the Pipeline's first item is ID 1. The Pipeline's Locations tab holds three example domains so you can see how rows fit together: `Software (Example)` with the product `My app (Example)`, `E-commerce (Example)` with the shop `My shop (Example)`, and `Newsletter (Example)` with no businesses, its folders straight under the root. The dropdowns offer only these until step 3.

1. On [Get your workspace](https://horology.horology-1e6.workers.dev/setup/get-your-workspace/), press **Copy the Pipeline**, then **Make a copy**. If the page has no link yet, ask whoever invited you and choose **File → Make a copy**.
2. In your copy, choose **Extensions → Apps Script**, then **Deploy → New deployment**. The type is **Web app**, **Execute as** is **Me** and **Who has access** is **Anyone**. Press **Deploy**. Anyone can reach the address, but it only answers you (see [site bridge](../subscription-agents/site_bridge.md)).
3. Press **Authorize access** and choose your account. Google says the app isn't verified, because it is your own copy. Press **Advanced**, then the **Go to** link, and allow everything it lists. Without all of it, the triggers or the sign-in fail later.
4. Reload the Pipeline and choose **Extensions → Horology → Open Horology workspace**. Its button opens the workspace on the site with your address filled in. Sign in once with Google.

**Expected result:** the workspace opens on **Create your workspace**.

**If it stops:**

- *The wrong account, or "You need access"*: use a private window signed in to only the account that owns the copy.
- *Couldn't reach your workspace*: in **Deploy → Manage deployments**, the type must be **Web app** and access **Anyone**.
- *This workspace belongs to another Google account*, and it is yours: in the editor, choose `checkBridgeAccount` in the function list and **Run**, and allow what it asks for. Its log says whether the owner check passes.
- *This workspace does not know its Pipeline yet*: open it from the Pipeline's menu once.

## Updating to a new release

The site names your script's release. When it is one release behind, **Update** appears in the top bar, before **Set up**. It opens the steps, with a prompt to paste into Claude Code or Codex. When it is older, the site shows the same steps instead of the workspace. To do it by hand, use the commands below. What changed is in [RELEASES.md](../../RELEASES.md).

```sh
cd Horology
git pull
cd google_appscript/pipeline-decisions
npm install
npm run update
```

The first time, connect this folder to your script instead of the last command. Turn on the Apps Script API at [script.google.com/home/usersettings](https://script.google.com/home/usersettings), then copy the **Script ID** from the Pipeline's **Extensions → Apps Script → Project Settings**:

```sh
npx clasp login
npm run setup -- --script-id YOUR_SCRIPT_ID
```

It moves the deployment you made in step 1 to the new code and saves its ID, so later updates need only `npm run update`. `.clasp.json` and `.horology.json` stay on your computer; Git ignores them.

- *Turn on the Apps Script API*: do that, wait a minute and run it again.
- *clasp is not signed in*: run `npx clasp login` with the account that owns the Pipeline.
- *already connected to script …*: this folder points at another script. Add `--force` to switch.
- *The tests failed*: nothing was sent. Run `git pull` and try again; if they still fail, report it.

`npm run update` runs the tests, sends the code and moves your existing deployment to it, so the address and your signed-in site stay the same. Then open **Set up → Check your Sheets** in the workspace: if the release needs a tab or column your Sheets don't have, **Add missing** adds them at the end. It never moves, renames or deletes anything.

If it says clasp did not push because the script's settings differ (for example after changing access in Apps Script's **Deploy** dialog), run `npm run update -- --force` to replace them with the repository's. If the script has more than one deployment, it lists them; choose yours with `npm run update -- --deployment DEPLOYMENT_ID`.

## 2. Create your workspace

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

Your Pipeline's **Registers** and **Templates** tabs still point at the starter files, so a bar under the page title asks you to finish setting up. Select **Open Set up** (or **Set up** at the top) and press **Create my workspace** in step 1. Do this before adding work. It:
- creates a `Horology` folder in My Drive, with `01_Registers` and `02_Templates` inside;
- copies each starter file into it without "(starter)" in the name, and points its row at the copy;
- points the Pipeline row at your own Pipeline and drops "(starter)" from its name;
- sets your registers' time zone from your browser. Dates the workspace writes follow the Pipeline's own time zone, which you can change under **File → Settings**;
- moves the Pipeline into `01_Registers` if Google allows it. If not, it says so, and you can drag it there;
- turns on the triggers, last, on your own Decision Register.

If a register could not be copied, it says which, and nothing after the copies runs. Press **Create my workspace** again to copy only what is left. Files you already own are left alone. A template that could not be copied doesn't hold you up: it stays on the **Set up** page with a **Copy to my Drive** button.

To do it by hand instead, copy each file with **File → Make a copy** and paste its link into the matching Location cell. Keep one row per register; the scripts find them by name. The **Read Me** tab has the rules for every column. Later, the `horology-template` skill writes new templates and offers to add their rows to Templates.

## 3. Add your domains and folders

```mermaid
flowchart TB
  root["<b>02_Example</b><br/>Root folder · Hub"]
  strat["<b>01_Strategy</b><br/>Subfolder · Agent output<br/>agents save direction and plans"]
  research["<b>02_Research</b><br/>Subfolder · Agent output<br/>agents save research"]
  synth["<b>03_Synthesis</b><br/>Subfolder · Agent output<br/>pages, notebooks, Sheets, slides"]
  assets["<b>04_Assets</b><br/>Subfolder · Agent output<br/>images, charts, data files"]
  brand["<b>05_Brand</b><br/>Subfolder · Agent reference<br/>your material, read for context"]
  digests["<b>06_Digests</b><br/>Subfolder · Agent output<br/>daily digests, one folder for all domains"]
  root --> strat
  root --> research
  root --> synth
  root --> assets
  root --> brand
  root --> digests
  shop["<b>04_Shop</b><br/>Root folder · Hub<br/>a domain with entities"]
  entity["<b>01_Caps</b><br/>Entity folder · Node<br/>one business"]
  eset["<b>01 to 05</b><br/>The same set: Strategy, Research,<br/>Synthesis, Assets, Brand"]
  shop --> entity --> eset
  classDef output fill:#e8f0fe,stroke:#1a73e8,color:#174ea6
  classDef input fill:#e6f4ea,stroke:#137333,color:#137333
  classDef struct fill:#f1f3f4,stroke:#80868b,color:#202124
  class strat,research,synth,assets,digests,eset output
  class brand input
  class root,shop,entity struct
```

Each domain (a business, product or area of work) gets a root folder; agents save into its Agent output folders and read its Agent reference folders. A domain that holds several businesses gets an entity folder per business, with the subfolders inside each.

The starter Pipeline comes with three example domains in **Locations**: Software (Example), E-commerce (Example) and Newsletter (Example). They show the shape and have no folder links.

1. Open **Folders** (menu → Folders, or **Open Folders** on the Set up page) and select **New folder**.
2. In the first row, leave **Parent folder** as *None, this is a new domain*, give it a name and leave **Drive link** empty. Its type is always **Hub**. **Folders to make inside it** lists the usual ones, all ticked: Strategy, Research, Synthesis, Assets and Brand, plus Digests while the workspace has no digests folder. Untick any you don't want. Keep **Synthesis**, because that is where agents save finished pages, notebooks and Sheets. For a domain that will hold several businesses, untick them all; each business gets its own set.
3. Select **Add another folder** for any other folder inside it. A new folder goes inside the one above when that one holds folders; change **Parent folder** to put it elsewhere. To make an entity (a business, product or client inside the domain), put a folder straight inside the domain and type its name in **Entity**; that folder becomes the entity's folder, with type Node, and it offers the usual folders in place of the domain. Folders inside it carry the entity automatically and pick a **Type**: **Agent output** (agents save here), **Agent reference** (your material, read for context), **Node** (holds other folders) or **Others** (agents leave it alone). Once a domain has entities, its folders go inside one of them. The line under each folder explains the type and shows its Locations row. Add a short **Purpose** if the name doesn't say what goes there. Names get a number prefix such as `01_Research`.
4. To use a folder you already have in Drive, paste its link in that row's **Drive link**. Nothing is created; the row is added with the folder's Drive name. Horology can't create folders inside a folder it didn't make, so it doesn't offer the usual folders there, and rows inside a linked folder need links too.
5. Select **Add folders**. Rows are added one at a time, parents first: new domains go inside the Horology folder that **Create my workspace** made, each Locations row is added, and the Domain and Entity dropdowns of the Pipeline, Decision Register and Document Index tables are updated. Each row shows **Added** with an Open link, **Failed** with the reason, or **Skipped** when the row it goes inside wasn't added. Fix any failed rows and select **Try again**; added rows are not repeated. Up to 25 folders at a time, counting the ticked ones.
6. Once your own domains are in and every folder has a link, select **Remove the examples** on the **Set up** page to delete the example rows. It deletes only example rows that have no folder link.
7. In the Document Index, set the **Workspace** dropdown to your workspace's name (`HOROLOGY_WORKSPACE` in `scripts/ops/local/.env`, `my-workspace` unless you change it) by hand.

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

After editing Locations by hand, the Set up page shows when the dropdowns no longer match. Select **Update the dropdowns** there. A row without a link shows on the Folders page, where you can paste it. The **Domains** tab fills itself from your Root and Entity folder rows, and agents treat it as the list of valid domains.

Once the skills are installed (step 4), you can do this by asking instead: "add a domain for our new product" runs `horology-workspace-setup`, which shows the folder tree, creates the folders after your yes and adds their rows.

Red rows are duplicates, orange rows break the folder structure (a missing parent, or a subfolder sitting directly under a root that has entities), and yellow cells are missing a link.

### Triggers and the Drive check

**Create my workspace** turned on the triggers: decisions typed straight into your Decision Register reach their Pipeline items after an edit, or within 10 minutes. Decisions made in the workspace always apply at once. If the Set up page says **Decisions typed in the Sheet aren't applied**, press **Turn on**. To stop them, run `stopTriggers` in the Apps Script editor.

On **Folders**, **Check Drive & update Locations** brings the Name and Parent cells back in step with Drive.

## 4. Run the document graph and install the skills

Agents need one MCP service, the document graph, and you run your own copy. It claims and records each run. In your own Google Cloud, it also searches your Drive documents.

Start on your own computer. Agents on that computer (Claude Code, Codex and Hermes) can use it straight away. Agents in the cloud can't reach your computer, and a local document graph doesn't read your Drive documents. For either, move to [your own Google Cloud](../gcp/own_cloud.md) later. It can use the same Neon database.

1. From your copy of this repository, run `./horology database`, then `./horology setup` ([details](local_install.md)). They save your Neon connection string, start the document graph and install the skills. It listens on `http://127.0.0.1:8765/mcp`, only on your computer, and has no sign-in. Never open the port to your network.
2. Open the workspace's **MCP** page. Under **Document graph**, select **Set it up**, then **Use this computer's**. For a service in your cloud, paste its `https://…/mcp` address and select **Save**.
3. Copy the Claude Code or Codex command the page shows and run it in Terminal.
4. In your cloud, share your files with the sync's service account and run it once: [share your files with the sync](../gcp/own_cloud.md#7-share-your-files-with-the-sync).
5. Optional: if you run the [gateway](../gcp/own_gateway.md), save its address under **Gateway** on the same page. Add any other MCP service in Claude or Codex directly.

Expected result: the MCP page shows the document graph as **On your computer**, and **Connect your agent** on the Set up page is done. A service in your cloud shows **Online** or **Offline**. Google can't reach your computer, so the page can't check a local service itself. Once a computer is connected, **Check now** shows which of its tools reach each service.

To stop the document graph, run `./horology stop`. If you started a service by hand, run `docker compose … down` with the same files. To remove an address, clear it on the MCP page and select **Save**. Claude and Codex stay connected until you also run `claude mcp remove NAME` and `codex mcp remove NAME`.

## 5. Connect Google and check the skills

`./horology setup` installs the skills in Claude Code and Codex on your computer. For the Claude app, or by hand:

- **Claude:** add the two connectors and upload the skill zips: [Claude skills and connectors](../subscription-agents/claude_skills.md).
- **Codex:** install the four plugins: [Codex plugins and connections](../subscription-agents/codex_setup.md).
- Both: connect Google Drive and Sheets in the platform's own connector settings.

The skills carry no workbook links. An agent uses the Pipeline link you give it, or finds `Horology — Pipeline` in your connected Drive, and follows its Registers tab from there.

## 6. Run your first item

1. On the workspace's **Pipeline** page, press **New item**. Give it a Title and a Domain, write the question in **Next step or research question**, and add it. A new item starts as Unassigned with no action. Open it, press **Edit**, choose Claude Code, Codex, ChatGPT or Hermes as **Agent type**, and set **Agent status** to **Ready**. ChatGPT requires Cloud and Hermes requires Local. You can also type the row into Master yourself, or ask an agent: "capture this idea in the Pipeline".
2. Ask the matching Claude Code, Codex or Hermes supervisor to "run the Ready items". ChatGPT is started by Codex. The item-mode worker claims the item, runs the specialists and saves their documents in your Agent output folders.
3. When the item reaches **Awaiting decision**, read the documents, then record your decision in the Decision Register (accepted, rework with instructions, parked or rejected). The script applies it.

Ask the supervisor "what's happening?" at any point. For a vague item, set Agent status to **Plan** first and the planner turns it into a sharper question or steps.

## 7. Optional: set up a watcher or other scheduled agents

A watcher is a scheduled agent that checks something regularly, such as competitor launches, campaigns or prices, and writes a dated report of what's new. Ask in Claude Code or Codex, e.g. "watch what our competitors launch every week". The `horology-watcher-setup` skill asks what to watch, which Agent reference folders to read, where to report, which connectors to allow and when to run. It shows the prompt and schedule before doing anything, then creates a Claude routine (runs in the cloud, at most hourly) or a Codex scheduled task, and records it on the **Watchers** tab of your Agent Register. Watchers report and may suggest follow-up work on the Pipeline's Proposals tab; they never act on what they find. A watcher can serve one goal (give it the goal's link) or watch a wider topic (leave the goal blank).

The same skill schedules the other agents that suit a timer, each marked by its **Type** on the Watchers tab: the **Digest** (daily report card), the **Planner** (scopes rows set to Plan), the **Strategy** run (proposes work for your goals; see Goals below), a periodic **Security review** of a repository, and the **Graph sync**. Ask, for example, "run the digest every weekday at 8". More: [the skills](skills.md#running-the-work-workflow-skills).

## Goals

Keep goals in the tool you already use (ClickUp, Notion, a Doc). Put a goal's link in the **Goal link** column of each Pipeline item that serves it; the item page shows it as a link, and agents read the goal through their own connector for that tool. Horology doesn't store or change goals.

The workspace's **Goals** page lists each goal with its items and progress. **Trace** shows the goal's proposals, items, decisions and documents in lanes, and **Open ↗** opens the goal in its own tool. When every item for a goal is finished, the goal shows as **Done**; closing it in its own tool is up to you. The **Activity** card lists your scheduled agents from the Agent Register's Watchers tab, with their newest reports. It needs an **Agent Register** row on the Pipeline's Registers tab. To have agents suggest the work that's missing, schedule the strategist ("review my goals every Monday at 9", Type **Strategy**) or ask once: "use horology-strategist to review my goals". It adds proposals to the Pipeline's **Proposals** tab; approve, edit or reject them on the Goals page. An approved Gap or New item becomes an Inbox item linked to its goal; nothing else changes until you approve.

The Pipeline needs the **Proposals** and **Goals** tabs for this. The starter Pipeline has them; in an older workbook, **Set up → Check your Sheets → Add missing** adds them.

ClickUp Sync, which posts status and milestone comments back to linked ClickUp tasks, is the maintainer's personal integration and isn't part of this setup. It's documented in [Apps Script runbook → ClickUp Sync](../subscription-agents/clasp.md#clickup-sync).

## Checklist

- [ ] Pipeline copied, script published, access allowed, workspace opens
- [ ] **Create my workspace** finished, with nothing left to copy
- [ ] Folders page: your domains and folders added; Set up page: example rows removed, every folder linked
- [ ] Locations has no red or orange rows
- [ ] `./horology check` shows everything **Ready**, and the document graph's address is saved on the MCP page
- [ ] Google Drive and Sheets connected in Claude or Codex, and a new session started
- [ ] First item run and decided
- [ ] Optional: a first watcher, or the digest, scheduled and its first run checked
