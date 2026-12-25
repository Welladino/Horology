<script setup>
import {computed,nextTick,ref,watch} from 'vue'
import SecondaryBar from '../components/layout/SecondaryBar.vue'
import SheetPanel from '../components/layout/SheetPanel.vue'
import MobileDock from '../components/mobile/MobileDock.vue'
import {isMobile} from '../composables/useMobile'
import {PhListNumbers} from '@phosphor-icons/vue'
import BaseButton from '../components/ui/BaseButton.vue'
import GuideSheet from '../components/guide/GuideSheet.vue'
import {PhArrowRight,PhArrowUpRight,PhBrowser,PhCompass,PhDesktop,PhEye,PhFolders,PhGraph,PhListChecks,PhPlugs,PhRobot,PhScales,PhSun} from '@phosphor-icons/vue'

// How Horology works, for people new to it: a fixed panel of topics on the left, one page each on the right.
// The sheet pictures are drawn from example data, not real sheets.
const emit=defineEmits(['navigate'])
const TOPICS=[
  {group:'Start here',key:'overview',title:'How Horology works',line:'The loop and the pieces',icon:PhCompass},
  {group:'Start here',key:'daily',title:'Your day to day',line:'What you do, and when',icon:PhSun},
  {group:'Pages',key:'pipeline',title:'Pipeline',line:'Add work and choose what runs',icon:PhListChecks,page:'Pipeline'},
  {group:'Pages',key:'decisions',title:'Decisions',line:'Review what agents propose',icon:PhScales,page:'Decisions'},
  {group:'Pages',key:'knowledge',title:'Knowledge',line:"What's been researched and decided",icon:PhGraph,page:'Knowledge'},
  {group:'Pages',key:'pages',title:'Pages',line:'Visual summaries, published',icon:PhBrowser,page:'Pages'},
  {group:'Pages',key:'folders',title:'Folders',line:'Where agents read and save',icon:PhFolders,page:'Folders'},
  {group:'Pages',key:'computers',title:'Computers',line:'Start runs from the workspace',icon:PhDesktop,page:'Computers'},
  {group:'Pages',key:'mcp',title:'MCP',line:'Your document graph and gateway',icon:PhPlugs,page:'MCP'},
  {group:'Agents',key:'agents',title:'What the agents do',line:'Who does what',icon:PhRobot},
  {group:'Agents',key:'watchers',title:'Watchers',line:'Questions answered on a schedule',icon:PhEye}
]
const GROUPS=[...new Set(TOPICS.map(t=>t.group))]
const current=ref('overview'),main=ref(null)
const topic=computed(()=>TOPICS.find(t=>t.key===current.value))
const next=computed(()=>TOPICS[TOPICS.findIndex(t=>t.key===current.value)+1]||null)
async function open(key){current.value=key;await nextTick();main.value?.scrollIntoView({block:'start'});globalThis.scrollTo?.({top:0})}

const LOOP=[
  {name:'Capture',you:'Add an idea or a question to the Pipeline.',agents:'Can add it for you, without duplicates.'},
  {name:'Plan',you:'Set Agent status to Plan if the item is still vague.',agents:'The planner turns it into one sharp question, or numbered steps.'},
  {name:'Run',you:'Set Agent status to Ready, then start a run.',agents:'Research the question, save documents to Drive and propose a decision.'},
  {name:'Decide',you:'Accept, rework, park or reject the proposal.',agents:'Wait for you. They never decide for you.'},
  {name:'Deliver',you:'Read the result and the short summary.',agents:'Make the detailed piece, like a plan or drafts, and a visual summary.'}
]
const PIPELINE={tabs:['Master','Steps','Locations','Templates','Registers'],head:['ID','Title','Domain','Type','Status','Stage','Agent status','Agent type'],rows:[
  ['41','Which payment provider for the shop?','E-commerce','Research','Awaiting decision','2',['No action','n'],'Claude Code'],
  ['42','Pricing page for the app','Software','Research','In progress','1',['Ready','g'],'Codex'],
  ['43','Weekly issue format','Newsletter','Idea','Inbox','0',['Plan','y'],'Unassigned'],
  ['44','Fix the signup email link','Software','Fix','Completed','4',['No action','n'],'Claude Code']]}
const LOCATIONS={tabs:['Master','Steps','Locations','Templates','Registers'],active:2,head:['Domain','Entity','Kind','Name','Type','Location','Purpose'],rows:[
  ['Software','','Root folder','03_Software','Hub','drive link','Everything for the app'],
  ['Software','My app','Entity folder','01_My_app','Node','drive link',''],
  ['Software','My app','Subfolder','01_Research',['Agent output','g'],'drive link','Research the agents write'],
  ['Software','My app','Subfolder','02_Notes',['Agent reference','v'],'drive link','Plans and notes for context']]}
const DECISIONS={tabs:['Decisions'],head:['Decision ID','Pipeline ID','Proposal','Status','Founder feedback'],rows:[
  ['D-0112','41','Use the provider with the lowest fees for small orders',['Proposed','y'],''],
  ['D-0108','38','Start with one landing page, then test two headlines',['Accepted','g'],''],
  ['D-0104','35','Build the export as a CSV first',['Rework','r'],'Check the file size limits first']]}
const INDEX={tabs:['Documents'],head:['Document ID','Title','Pipeline ID','Type','Graph'],rows:[
  ['DOC-0230','Payment providers compared','41','Research','Synced'],
  ['DOC-0231','Payment provider recommendation','41','Direction','Synced'],
  ['DOC-0224','Pricing page plan','42','Plan','Waiting']]}
const FOLDER_TYPES=[['Hub',"A domain's own folder. Everything for that area of work goes inside it."],['Node',"Holds other folders. Agents don't read or save here."],['Agent output','Agents save their documents here.','g'],['Agent reference','Your own material. Agents read it for context and never change it.','v'],['Others','Agents leave it alone.']]
// The longer explanations live on the site's blog; the guide keeps the quick reference for using each page.
const READS=[
  ['how-work-moves','How a piece of work moves','The stages, your decisions, and goals'],
  ['what-agents-do',"What agents do and don't do",'The team, their memory, and the lines they keep'],
  ['what-stays-yours','What stays yours','Your data, your accounts, your services']
]
const AGENTS=[
  {group:'Running the work',list:[['Supervisor','Runs Ready items, one session each, picks the specialists, checks their work and reports back.'],['Planner','Turns a vague item set to Plan into a sharp question or numbered steps.'],['Capture and triage','Records ideas and requests as Pipeline rows, without duplicates.'],['Digest','A daily Google Doc of what finished and what is waiting on you.'],['Workspace setup','Adds domains and folders after showing you the tree.'],['Template','Writes or revises a document template.'],['Watcher setup','Sets up a scheduled agent that checks something regularly.']]},
  {group:'Doing the work',list:[['Research','Answers a bounded question with sources, options and a recommendation.'],['Technical assessment','Whether and how to build a software change, with cost and effort.'],['Security review','A read-only review of a repository or system, with prioritised findings.'],['Go-to-market','Who the customer is, positioning and the first channels.'],['Marketing strategy','A marketing plan once the go-to-market direction is agreed.'],['Content planner','A content calendar, briefs and draft copy.'],['Synthesis','The short visual summary at the end of a run.']]}
]
// Phones: the list on the left is a sheet, and picking an entry closes it.
const railOpen=ref(false)
watch(current,()=>{if(isMobile.value)globalThis.scrollTo({top:0})})
const dock=computed(()=>[{label:'Topics',icon:PhListNumbers,run:()=>{railOpen.value=true}}])
</script>

<template>
  <SecondaryBar title="Guide" subtitle="How the sheets, agents and decisions fit together." />
  <div class="rail-layout">
    <SheetPanel tag="nav" class="rail" label="Guide topics" title="Topics" :open="railOpen" @close="railOpen=false" @click="$event.target.closest('.rail-step,.setup-guide-link button') && (railOpen=false)">
      <template v-for="g in GROUPS" :key="g">
        <p class="rail-group">{{g}}</p>
        <button v-for="t in TOPICS.filter(t=>t.group===g)" :key="t.key" type="button" class="rail-step" :aria-current="current===t.key ? 'page' : undefined" @click="open(t.key)">
          <span class="rail-icon" aria-hidden="true"><component :is="t.icon" :size="17"/></span>
          <span><b>{{t.title}}</b><small>{{t.line}}</small></span>
        </button>
      </template>
    </SheetPanel>

    <main ref="main" class="rail-main guide">
      <span class="guide-kicker">{{topic.group}}</span>
      <h2>{{topic.title}}</h2>

      <template v-if="current==='overview'">
        <p class="guide-lead">Horology is a small team of AI agents that research, assess and plan work for you, while you keep the decisions. You keep a list of work in a Google Sheet. The agents work in Claude or Codex, their results land as Google Docs in your Drive, and you decide what happens next.</p>
        <h3>The loop</h3>
        <ol class="guide-loop">
          <li v-for="(s,i) in LOOP" :key="s.name"><span class="guide-loop-n">{{i+1}}</span><strong>{{s.name}}</strong><span class="guide-who">You</span><p>{{s.you}}</p><span class="guide-who v">Agents</span><p>{{s.agents}}</p></li>
        </ol>
        <p class="guide-callout"><b>Nothing runs by itself.</b> Ready only says what should happen next. A run starts when you ask for it, either from an item's page if a computer is connected or by asking Claude Code or Codex to "run the Ready items". Agents never accept their own proposals, and accepting research doesn't approve building anything.</p>
        <h3>Read more</h3>
        <ul class="guide-reads">
          <li v-for="[slug,title,line] in READS" :key="slug"><a :href="'/blog/'+slug+'/'" target="_blank" rel="noopener"><span><b>{{title}}</b><small>{{line}}</small></span><PhArrowUpRight :size="15" aria-hidden="true"/></a></li>
        </ul>
      </template>

      <template v-else-if="current==='daily'">
        <p class="guide-lead">Most days take a few minutes to add what came up, choose what runs, and decide on what came back.</p>
        <ol class="guide-steps">
          <li><b>Add work</b> with <b>New item</b> on the Pipeline page, or ask an agent to capture it.</li>
          <li><b>Mark what's next.</b> Plan for items that need scoping, Ready for items to run.</li>
          <li><b>Start a run</b> from the item's page, or ask Claude Code or Codex to "run the Ready items".</li>
          <li><b>Read the results</b> in your Agent output folders, or ask the supervisor "what did item 42 find?".</li>
          <li><b>Decide</b> on the Decisions page. Rework needs a note saying what to change.</li>
          <li><b>Keep your material current.</b> Put documents you want agents to use in Agent reference folders, and add new folders on the Folders page.</li>
        </ol>
        <p class="guide-callout">The daily digest tells you what finished and what is waiting on you, so you don't need to check the sheets for that. Ask an agent to "run the digest every weekday at 8" to schedule it.</p>
      </template>

      <template v-else-if="current==='pipeline'">
        <p class="guide-lead">The Pipeline is your list of work. Each row is one piece of work, with its question, domain, status and which agent takes it.</p>
        <GuideSheet :sheet="PIPELINE" caption="Pipeline, Master tab. Example rows." />
        <h3>The columns that matter most</h3>
        <dl class="guide-defs">
          <div><dt>Status</dt><dd>Where the work is: Inbox, In progress, Awaiting decision, Completed, Parked or Rejected. Agents update it as they go.</dd></div>
          <div><dt>Stage</dt><dd>Which step of the route it has reached, from 0 (captured) to 4 (summary made).</dd></div>
          <div><dt>Agent status</dt><dd>What you want next. <b>Plan</b> sends it to the planner, <b>Ready</b> marks it to run, <b>No action</b> leaves it alone.</dd></div>
          <div><dt>Agent type</dt><dd>Which tool runs it: Claude Code, Codex, ChatGPT Work, Hermes or Manual.</dd></div>
          <div><dt>Next step</dt><dd>The question the next run answers. The sharper it is, the better the result.</dd></div>
        </dl>
        <h3>On the Pipeline page</h3>
        <p>Search and filter the list, add an item with <b>New item</b>, and open an item to edit it, see its decision and documents, and start or release a run.</p>
      </template>

      <template v-else-if="current==='decisions'">
        <p class="guide-lead">When a run finishes investigating, the item moves to <b>Awaiting decision</b> and a proposed decision appears here. You read the documents behind it and choose what happens next.</p>
        <div class="guide-choices">
          <span><i class="sh-pill g">Accept</i>Agents go on to the detailed deliverable.</span>
          <span><i class="sh-pill r">Rework</i>Write what to change. The item goes back to Ready with your notes.</span>
          <span><i class="sh-pill n">Park</i>Keep it for later. No agent works on it.</span>
          <span><i class="sh-pill n">Reject</i>Close it. The history stays.</span>
        </div>
        <GuideSheet :sheet="DECISIONS" caption="Decision Register. Example rows." />
        <p>You can reword a proposal before accepting it, and revise a decision later if things change. Agents never accept their own proposals.</p>
      </template>

      <template v-else-if="current==='knowledge'">
        <p class="guide-lead">Knowledge shows how your items, decisions and documents connect, so you can see what is already known before starting something new.</p>
        <p>Every document a run makes is listed in the Document Index, with the item it belongs to. The sync copies the documents you include into the document graph, so later runs can find them and build on them instead of starting over.</p>
        <GuideSheet :sheet="INDEX" caption="Document Index. Example rows." />
        <p>Agents search the graph at the start of their work. You can too. Ask an agent "what do we already know about pricing?"</p>
      </template>

      <template v-else-if="current==='pages'">
        <p class="guide-lead">Pages lists the short visual summaries agents published at the end of their work, so you can read a result without opening every document.</p>
        <p>Each page is linked to its Pipeline item, the document it summarises and the run that made it. Agents publish them privately through Horology's gateway, not to the open web.</p>
      </template>

      <template v-else-if="current==='folders'">
        <p class="guide-lead">Folders shows the Drive folders listed on the Pipeline's Locations tab. Agents only read and save in folders listed there.</p>
        <p>A <b>domain</b> is an area of work, like a product, a shop or a newsletter. Inside it you can add businesses and folders. Each folder has a type that tells agents what to do with it.</p>
        <dl class="guide-defs">
          <div v-for="[t,line,tone] in FOLDER_TYPES" :key="t"><dt><i class="sh-pill" :class="tone">{{t}}</i></dt><dd>{{line}}</dd></div>
        </dl>
        <GuideSheet :sheet="LOCATIONS" :link-column="5" caption="Pipeline, Locations tab. Example rows." />
        <p>Choose <b>New folder</b> to create a folder in Drive or add one you already have. <b>Check Drive</b> updates names and parents when you've moved or renamed folders in Drive.</p>
      </template>

      <template v-else-if="current==='computers'">
        <p class="guide-lead">Connecting a computer lets you press <b>Run</b> on a Pipeline item and have it start on your Mac. It's optional.</p>
        <p>A small runner on your Mac checks for runs you requested and starts Claude Code, Codex or Hermes for each one. You connect it once by pasting a command from the Computers page into Terminal. The page shows whether each computer is online and which agents it found. Each agent's <b>checks</b> open in the side panel, and <b>Check now</b> looks at its connections and skills.</p>
        <h3>Hermes</h3>
        <p>Hermes is an optional agent runtime that runs in Docker on your Mac. A Hermes run starts by messaging <b>Coordinator</b>, which hands the item to its teammates on Hermes's own task board:</p>
        <dl class="guide-defs">
          <dt>Coordinator</dt><dd>Reads the Pipeline and dispatches. It never changes a row or writes a deliverable.</dd>
          <dt>Operator</dt><dd>Does the item's work: research, documents, the Pipeline and register updates, and the run record.</dd>
          <dt>Explorer</dt><dd>Does code steps in an isolated sandbox (Modal), and returns a branch and test results to Operator.</dd>
        </dl>
        <p>Hermes uses Composio for Google and Modal for its sandbox. You set both up in their own dashboards and in Hermes. The workspace only checks them.</p>
        <p>Without a connected computer, start runs yourself. Open Claude Code or Codex and ask it to "run the Ready items" or "run item 42".</p>
      </template>

      <template v-else-if="current==='mcp'">
        <p class="guide-lead">MCP is how agents reach the document graph and the gateway. You run your own copies, on your computer or in your own cloud.</p>
        <dl class="guide-defs">
          <div><dt>Document graph</dt><dd>Required. Claims and records each run, and finds what has already been researched and decided.</dd></div>
          <div><dt>Gateway</dt><dd>Optional. Capped web search and page reading, and publishing private pages.</dd></div>
        </dl>
        <p>Start with the document graph on your computer. Agents on that computer can use it straight away. Agents in the cloud can only reach a service in your cloud. Save each address on the MCP page. It shows how to add the service to Claude or Codex, and checks that services in your cloud are online.</p>
      </template>

      <template v-else-if="current==='agents'">
        <p class="guide-lead">You talk to one agent, the <b>supervisor</b>, unless you name another. It reads the item, chooses the specialists, runs them, checks their work and reports back. Ask it "what's happening?" at any time.</p>
        <section v-for="g in AGENTS" :key="g.group">
          <h3>{{g.group}}</h3>
          <dl class="guide-defs">
            <div v-for="[name,line] in g.list" :key="name"><dt>{{name}}</dt><dd>{{line}}</dd></div>
          </dl>
        </section>
        <p>For what agents won't do and where they run, read <a href="/blog/what-agents-do/" target="_blank" rel="noopener">What agents do and don't do</a>.</p>
        <p class="guide-callout">Before starting, agents search the document graph for what is already known, read your Agent reference folders for the item's domain, and copy the right template. They save only into Agent output folders, and ask you when no folder fits.</p>
      </template>

      <template v-else-if="current==='watchers'">
        <p class="guide-lead">Some work is a standing question rather than a one-off item. What did competitors launch this week? Did prices change? A <b>watcher</b> answers it on a schedule.</p>
        <p>Each watcher is a row on the Watchers tab of the Agent Register, plus a scheduled task in Claude or Codex that runs it. Each run reads its last report so it reports only what is new, writes a dated report in an Agent output folder and adds it to the Document Index. It never acts on what it finds.</p>
        <p>Set one up by asking an agent, for example "watch what our competitors launch every week".</p>
      </template>

      <footer class="guide-foot">
        <BaseButton v-if="topic.page" variant="primary" @click="emit('navigate',topic.page)">Open {{topic.page}} <PhArrowUpRight :size="15" aria-hidden="true"/></BaseButton>
        <BaseButton v-if="next" @click="open(next.key)">Next: {{next.title}} <PhArrowRight :size="15" aria-hidden="true"/></BaseButton>
      </footer>
    </main>
  </div>
  <MobileDock label="Guide options" :actions="dock"/>
</template>

<style scoped>
.guide{max-width:1000px;font-size:13.5px;line-height:1.65;scroll-margin-top:70px}
.guide-kicker{display:block;margin-bottom:4px;color:#8e8e98;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
.guide h2{margin-bottom:10px}
.guide h3{font-size:14px;color:#ededf1;margin:24px 0 10px}
.guide p{margin:0 0 12px;max-width:780px}
.guide-lead{font-size:14.5px;color:#e4e4e7}
.guide-loop{list-style:none;padding:0;margin:4px 0 16px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.guide-loop li{position:relative;display:flex;flex-direction:column;padding:12px;border:1px solid #34343c;border-radius:10px;background:#1a1a1e;font-size:12px;line-height:1.45}
.guide-loop li p{margin:2px 0 8px;color:#c7c7ce}
.guide-loop strong{color:#ededf1;font-size:13.5px;margin:6px 0 8px}
.guide-loop-n{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:#3a3456;color:#e4dcff;font-size:11px;font-weight:700}
.guide-who{font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#7fb3ff}.guide-who.v{color:#c9bfff}
.guide-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;margin:4px 0 16px}
.guide-card{display:grid;align-content:start;gap:3px;padding:11px 13px;border:1px solid #34343c;border-left:3px solid #5b8def;border-radius:9px;background:#1a1a1e;font-size:12.5px;line-height:1.5}.guide-card.v{border-left-color:#a78bfa}
.guide-card b{color:#ededf1;font-size:13px}
.guide-callout{padding:11px 14px;border:1px solid #6b5a2a;border-radius:9px;background:#221f16;color:#e6dcc0}
.guide-choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin:4px 0 14px;font-size:12.5px}
.guide-choices>span{display:flex;flex-direction:column;align-items:flex-start;gap:5px;padding:10px 12px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e}
.guide-defs{display:grid;gap:0;margin:4px 0 14px;max-width:820px;border:1px solid #2c2c33;border-radius:10px;background:#1a1a1e;overflow:hidden}
.guide-defs div{display:grid;grid-template-columns:170px minmax(0,1fr);gap:14px;padding:9px 14px;border-bottom:1px solid #26262b}.guide-defs div:last-child{border-bottom:0}
.guide-defs dt{color:#ededf1;font-weight:700;font-size:12.5px}.guide-defs dd{margin:0;font-size:12.5px;color:#aaaab4}
.guide-steps{margin:4px 0 14px;padding-left:20px;max-width:780px}.guide-steps li{margin-bottom:8px}.guide-steps b{color:#ededf1}
.sh-pill{display:inline-block;font-style:normal;border-radius:999px;padding:0 8px;font-size:11px;font-weight:600;background:#f1f3f4;color:#3c4043}
.sh-pill.g{background:#e6f4ea;color:#137333}.sh-pill.r{background:#fce8e6;color:#a50e0e}.sh-pill.v{background:#f3e8fd;color:#681da8}
.guide-reads{list-style:none;margin:4px 0 16px;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px}
.guide-reads a{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 13px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e;color:#ededf1;text-decoration:none}
.guide-reads a:hover{border-color:#4d4675}.guide-reads b{display:block;font-size:13px}.guide-reads small{display:block;color:#8e8e98;font-size:12px;margin-top:2px}
.guide-foot{display:flex;flex-wrap:wrap;gap:10px;margin-top:30px;padding-top:16px;border-top:1px solid #2c2c33}
@media(max-width:1100px){.guide-loop{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.guide-loop{grid-template-columns:1fr}.guide-defs div{grid-template-columns:1fr;gap:2px}}
</style>
