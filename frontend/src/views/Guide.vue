<script setup>
import {onMounted,onUnmounted,ref} from 'vue'
import SecondaryBar from '../components/SecondaryBar.vue'
import BaseButton from '../components/BaseButton.vue'

// How Horology works, for people new to it. The pictures are drawn from example data, not real sheets.
const emit=defineEmits(['navigate'])
const SECTIONS=[['pieces','The pieces'],['flow','How work moves'],['decide','Reviewing a decision'],['agents','What the agents do'],['watchers','Watchers'],['daily','Your part day to day']]
const current=ref('pieces'),body=ref(null)
function jump(id){current.value=id;body.value?.querySelector('#guide-'+id)?.scrollIntoView({behavior:'smooth',block:'start'})}
let observer=null
onMounted(()=>{
  if(!globalThis.IntersectionObserver)return
  observer=new IntersectionObserver(entries=>{const seen=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0];if(seen)current.value=seen.target.id.replace('guide-','')},{rootMargin:'-80px 0px -60% 0px'})
  body.value?.querySelectorAll('section[id]').forEach(s=>observer.observe(s))
})
onUnmounted(()=>observer?.disconnect())

const COLS='ABCDEFGHIJ'
const PIPELINE={tabs:['Master','Steps','Locations','Templates','Registers'],head:['ID','Title','Domain','Type','Status','Stage','Agent status','Agent type'],rows:[
  ['41','Which payment provider for the shop?','E-commerce','Research','Awaiting decision','2',['No action','n'],'Claude Code'],
  ['42','Pricing page for the app','Software','Research','In progress','1',['Ready','g'],'Codex'],
  ['43','Weekly issue format','Newsletter','Idea','Inbox','0',['Plan','y'],'Unassigned'],
  ['44','Fix the signup email link','Software','Fix','Completed','4',['No action','n'],'Claude Code']]}
const LOCATIONS={tabs:['Master','Steps','Locations','Templates','Registers'],active:2,head:['Domain','Entity','Kind','Folder','Type','Location'],rows:[
  ['Software','','Root folder','03_Software','Hub','drive link'],
  ['Software','My app','Entity folder','My app','Node','drive link'],
  ['Software','My app','Subfolder','01_Research',['Agent output','g'],'drive link'],
  ['Software','My app','Subfolder','02_Notes',['Agent reference','v'],'drive link']]}
const DECISIONS={tabs:['Decisions'],head:['Decision ID','Pipeline ID','Proposal','Status','Founder feedback'],rows:[
  ['D-0112','41','Use the provider with the lowest fees for small orders',['Proposed','y'],''],
  ['D-0108','38','Start with one landing page, then test two headlines',['Accepted','g'],''],
  ['D-0104','35','Build the export as a CSV first',['Rework','r'],'Check the file size limits first']]}
const INDEX={tabs:['Documents'],head:['Document ID','Title','Pipeline ID','Type','Graph'],rows:[
  ['DOC-0230','Payment providers compared','41','Research','Synced'],
  ['DOC-0231','Payment provider recommendation','41','Direction','Synced'],
  ['DOC-0224','Pricing page plan','42','Plan','Waiting']]}
const cell=v=>Array.isArray(v)?v:[v,'']
</script>

<template>
  <SecondaryBar title="Guide" subtitle="How the sheets, agents and decisions fit together."><BaseButton @click="emit('navigate','Setup')">Back to Set up</BaseButton></SecondaryBar>
  <div class="guide">
    <nav class="guide-nav" aria-label="Guide sections">
      <button v-for="s in SECTIONS" :key="s[0]" type="button" :aria-current="current===s[0] ? 'location' : undefined" @click="jump(s[0])">{{s[1]}}</button>
    </nav>
    <div ref="body" class="guide-body">
      <p class="guide-lead">Horology is a small team of AI agents that research, assess and plan work for you, while you keep the decisions. You keep a list of work in a Google Sheet. The agents do the work in Claude Code or Codex sessions, their results land as Google Docs in your Drive, and you accept, rework, park or reject each one.</p>

      <section id="guide-pieces">
        <h2>The pieces</h2>
        <div class="guide-cards">
          <div class="guide-card"><b>Pipeline</b><span>Google Sheet. One row per piece of work, with its question, domain, status and which agent takes it. Its other tabs describe your workspace: Locations, Templates and Registers.</span></div>
          <div class="guide-card"><b>Decision Register</b><span>Google Sheet. One row per decision, with your feedback when you ask for rework.</span></div>
          <div class="guide-card"><b>Document Index</b><span>Google Sheet. One row for each document the work produced, linked to its Pipeline item.</span></div>
          <div class="guide-card"><b>Drive folders</b><span>Grouped by domain. Agents read your Agent reference folders and save only into Agent output folders.</span></div>
          <div class="guide-card v"><b>Agents</b><span>Skills installed in Claude and Codex. The supervisor picks the specialists for an item and checks their work.</span></div>
          <div class="guide-card v"><b>Document graph</b><span>Searchable memory of what has been researched and decided, so agents build on it instead of starting over.</span></div>
        </div>
        <p>This is the Pipeline's Master tab. Each row is a piece of work. You add rows and choose what runs next. Agents update the status as they go.</p>
        <figure class="sheet">
          <div class="sheet-grid" :style="{gridTemplateColumns:'34px repeat('+PIPELINE.head.length+',minmax(80px,auto))'}">
            <span class="sh-corner"></span><span v-for="(h,i) in PIPELINE.head" :key="'c'+i" class="sh-col">{{COLS[i]}}</span>
            <span class="sh-row">1</span><span v-for="h in PIPELINE.head" :key="h" class="sh-head">{{h}}</span>
            <template v-for="(r,ri) in PIPELINE.rows" :key="ri"><span class="sh-row">{{ri+2}}</span><span v-for="(v,ci) in r" :key="ci" class="sh-cell"><i v-if="cell(v)[1]" class="sh-pill" :class="cell(v)[1]">{{cell(v)[0]}}</i><template v-else>{{v}}</template></span></template>
          </div>
          <div class="sheet-tabs"><span v-for="(t,i) in PIPELINE.tabs" :key="t" :class="{on:i===0}">{{t}}</span></div>
          <figcaption>Pipeline, Master tab. Example rows.</figcaption>
        </figure>
        <p>The Locations tab lists your folders. A <b>domain</b> is an area of work, like a product, a shop or a newsletter. Each folder has a type that tells agents what to do with it. You add domains and folders on the Set up page.</p>
        <figure class="sheet">
          <div class="sheet-grid" :style="{gridTemplateColumns:'34px repeat('+LOCATIONS.head.length+',minmax(80px,auto))'}">
            <span class="sh-corner"></span><span v-for="(h,i) in LOCATIONS.head" :key="'c'+i" class="sh-col">{{COLS[i]}}</span>
            <span class="sh-row">1</span><span v-for="h in LOCATIONS.head" :key="h" class="sh-head">{{h}}</span>
            <template v-for="(r,ri) in LOCATIONS.rows" :key="ri"><span class="sh-row">{{ri+2}}</span><span v-for="(v,ci) in r" :key="ci" class="sh-cell" :class="{link:ci===5}"><i v-if="cell(v)[1]" class="sh-pill" :class="cell(v)[1]">{{cell(v)[0]}}</i><template v-else>{{v}}</template></span></template>
          </div>
          <div class="sheet-tabs"><span v-for="(t,i) in LOCATIONS.tabs" :key="t" :class="{on:i===LOCATIONS.active}">{{t}}</span></div>
          <figcaption>Pipeline, Locations tab. Hub is a domain's own folder, Node holds other folders, and Others is left alone by agents.</figcaption>
        </figure>
      </section>

      <section id="guide-flow">
        <h2>How work moves</h2>
        <ol class="guide-stages">
          <li><b>0</b><span><strong>Capture</strong>An idea or question is added. Nothing runs yet.</span></li>
          <li><b>1</b><span><strong>Investigate</strong>You set Agent status to Ready. A run researches the question and proposes what to do.</span></li>
          <li><b>2</b><span><strong>Your decision</strong>You read the documents and accept, rework, park or reject.</span></li>
          <li><b>3</b><span><strong>Deliverable</strong>An accepted proposal becomes the detailed piece, like a plan or drafts.</span></li>
          <li><b>4</b><span><strong>Synthesis</strong>The same run makes a short visual summary. The item is Completed.</span></li>
        </ol>
        <p>That is the <b>investigation route</b>, for Idea, Research, Direction and Plan items. <b>Feature, Enhancement, Refactor and Fix</b> items take the shorter <b>implementation route</b>. One run writes the plan, makes the change and writes an Implementation report. If it needs your choice it stops with a question for you, and carries on once you answer.</p>
        <p class="guide-callout"><b>Nothing runs by itself.</b> Ready only says what should happen next. A run starts when you ask for it: from an item's page here if a computer is connected, or by asking Claude Code or Codex to "run the Ready items". Agents never accept their own proposals, and accepting research doesn't approve building anything.</p>
      </section>

      <section id="guide-decide">
        <h2>Reviewing a decision</h2>
        <p>When a run finishes Stage 1 the item moves to <b>Awaiting decision</b> and a proposed decision appears in the Decision Register. Open it from the Decisions page here. You'll see the proposal, the documents behind it and four choices.</p>
        <div class="guide-choices">
          <span><i class="sh-pill g">Accept</i>Agents go on to the Stage 3 deliverable.</span>
          <span><i class="sh-pill r">Rework</i>Write what to change. The item goes back to Ready with your notes.</span>
          <span><i class="sh-pill n">Park</i>Keep it for later. No agent works on it.</span>
          <span><i class="sh-pill n">Reject</i>Close it. The history stays.</span>
        </div>
        <figure class="sheet">
          <div class="sheet-grid" :style="{gridTemplateColumns:'34px repeat('+DECISIONS.head.length+',minmax(80px,auto))'}">
            <span class="sh-corner"></span><span v-for="(h,i) in DECISIONS.head" :key="'c'+i" class="sh-col">{{COLS[i]}}</span>
            <span class="sh-row">1</span><span v-for="h in DECISIONS.head" :key="h" class="sh-head">{{h}}</span>
            <template v-for="(r,ri) in DECISIONS.rows" :key="ri"><span class="sh-row">{{ri+2}}</span><span v-for="(v,ci) in r" :key="ci" class="sh-cell"><i v-if="cell(v)[1]" class="sh-pill" :class="cell(v)[1]">{{cell(v)[0]}}</i><template v-else>{{v}}</template></span></template>
          </div>
          <div class="sheet-tabs"><span class="on">Decisions</span></div>
          <figcaption>Decision Register. Example rows.</figcaption>
        </figure>
        <p>Every document a run makes is listed in the Document Index, with the item it belongs to. The sync copies the ones you include into the document graph, so later runs can find them.</p>
        <figure class="sheet">
          <div class="sheet-grid" :style="{gridTemplateColumns:'34px repeat('+INDEX.head.length+',minmax(80px,auto))'}">
            <span class="sh-corner"></span><span v-for="(h,i) in INDEX.head" :key="'c'+i" class="sh-col">{{COLS[i]}}</span>
            <span class="sh-row">1</span><span v-for="h in INDEX.head" :key="h" class="sh-head">{{h}}</span>
            <template v-for="(r,ri) in INDEX.rows" :key="ri"><span class="sh-row">{{ri+2}}</span><span v-for="(v,ci) in r" :key="ci" class="sh-cell">{{v}}</span></template>
          </div>
          <div class="sheet-tabs"><span class="on">Documents</span></div>
          <figcaption>Document Index. Example rows.</figcaption>
        </figure>
      </section>

      <section id="guide-agents">
        <h2>What the agents do</h2>
        <p>You talk to one agent, the <b>supervisor</b>, unless you name another. It reads the item, chooses the specialists, runs them, checks their work and reports back. Ask it "what's happening?" at any time.</p>
        <dl class="guide-agents">
          <div><dt>Supervisor</dt><dd>Runs Ready items, one session each, and reports what it found.</dd></div>
          <div><dt>Planner</dt><dd>Turns a vague item set to Plan into a sharp question or numbered steps.</dd></div>
          <div><dt>Capture and triage</dt><dd>Records ideas and requests as Pipeline rows, without duplicates.</dd></div>
          <div><dt>Research</dt><dd>Answers a bounded question with sources, options and a recommendation.</dd></div>
          <div><dt>Technical assessment</dt><dd>Whether and how to build a software change, with cost and effort.</dd></div>
          <div><dt>Security review</dt><dd>A read-only review of a repository or system, with prioritised findings.</dd></div>
          <div><dt>Go-to-market</dt><dd>Who the customer is, positioning and the first channels.</dd></div>
          <div><dt>Marketing strategy</dt><dd>A marketing plan once the go-to-market direction is agreed.</dd></div>
          <div><dt>Content planner</dt><dd>A content calendar, briefs and draft copy.</dd></div>
          <div><dt>Digest</dt><dd>A daily Google Doc of what finished and what's waiting on you.</dd></div>
          <div><dt>Workspace setup</dt><dd>Adds domains and folders after showing you the tree.</dd></div>
          <div><dt>Template</dt><dd>Writes or revises a document template.</dd></div>
        </dl>
        <p>Before starting, agents search the document graph for what is already known, read your Agent reference folders for the item's domain, and copy the right template. They save only into Agent output folders and ask you when no folder fits.</p>
      </section>

      <section id="guide-watchers">
        <h2>Watchers</h2>
        <p>Some work is a standing question rather than a one-off item. What did competitors launch this week? Did prices change? A <b>watcher</b> answers it on a schedule.</p>
        <p>Each watcher is a row on the Watchers tab of the Agent Register, plus a scheduled task in Claude or Codex that runs it. Each run reads its last report so it reports only what is new, writes a dated report in an Agent output folder and adds it to the Document Index. It never acts on what it finds. Set one up by asking, for example "watch what our competitors launch every week".</p>
      </section>

      <section id="guide-daily">
        <h2>Your part day to day</h2>
        <ol class="guide-steps">
          <li><b>Add work</b> with the + button on the Pipeline page, or ask an agent to capture it.</li>
          <li><b>Mark what's next.</b> Plan for items that need scoping, Ready for items to run.</li>
          <li><b>Start a run</b> from the item's page, or ask Claude Code or Codex to "run the Ready items".</li>
          <li><b>Read the results</b> in your Agent output folders, or ask the supervisor for a summary.</li>
          <li><b>Decide</b> on the Decisions page. Rework needs a note saying what to change.</li>
          <li><b>Keep your material current.</b> Put the documents you want agents to use in Agent reference folders, and add new folders on the Set up page.</li>
        </ol>
        <p>The daily digest tells you what finished and what is waiting on you, so you don't need to check the sheets for that.</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.guide{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:calc(100vh - 116px)}
.guide-nav{position:sticky;top:116px;align-self:start;display:flex;flex-direction:column;gap:2px;padding:20px 12px;border-right:1px solid #2c2c33;min-height:calc(100vh - 116px)}
.guide-nav button{border:0;background:none;color:#aaaab4;text-align:left;padding:8px 10px;border-radius:7px;font-size:13px}
.guide-nav button:hover{background:#1e1e22;color:#ededf1}.guide-nav button[aria-current]{background:#26252e;color:#ededf1;font-weight:700}
.guide-body{padding:22px 32px 80px;max-width:1000px;color:#c7c7ce;font-size:13.5px;line-height:1.65}
.guide-body section{scroll-margin-top:130px;padding-top:6px;margin-bottom:26px}
.guide-body h2{font-size:17px;color:#ededf1;margin:8px 0 10px}
.guide-body p{margin:0 0 12px;max-width:780px}
.guide-lead{font-size:14.5px;color:#e4e4e7}
.guide-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px;margin:4px 0 16px}
.guide-card{display:grid;align-content:start;gap:3px;padding:11px 13px;border:1px solid #34343c;border-left:3px solid #5b8def;border-radius:9px;background:#1a1a1e;font-size:12.5px;line-height:1.5}.guide-card.v{border-left-color:#a78bfa}
.guide-card b{color:#ededf1;font-size:13px}
.sheet{margin:6px 0 18px;border:1px solid #d6d6db;border-radius:8px;overflow:hidden;background:#fff;color:#202124;font-family:Arial,Helvetica,sans-serif;max-width:100%}
.sheet-grid{display:grid;overflow-x:auto;font-size:11.5px}
.sheet-grid>span{padding:4px 7px;border-right:1px solid #e2e2e2;border-bottom:1px solid #e2e2e2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.sh-corner,.sh-col,.sh-row{background:#f8f9fa;color:#5f6368;text-align:center;font-size:10.5px}
.sh-head{font-weight:700;background:#e8f0fe;color:#174ea6}
.sh-cell.link{color:#1a73e8;text-decoration:underline}
.sh-pill{display:inline-block;font-style:normal;border-radius:999px;padding:0 8px;font-size:11px;font-weight:600;background:#f1f3f4;color:#3c4043}
.sh-pill.g{background:#e6f4ea;color:#137333}.sh-pill.y{background:#fef7e0;color:#7a4f01}.sh-pill.r{background:#fce8e6;color:#a50e0e}.sh-pill.v{background:#f3e8fd;color:#681da8}
.sheet-tabs{display:flex;gap:2px;padding:0 8px;background:#f1f3f4;border-top:1px solid #dadce0;font-size:11px}
.sheet-tabs span{padding:5px 12px;color:#5f6368}.sheet-tabs span.on{background:#fff;color:#1a73e8;font-weight:700;border-bottom:2px solid #1a73e8}
.sheet figcaption{padding:6px 10px;background:#fafafa;color:#5f6368;font-size:11px;border-top:1px solid #eee}
.guide-stages{list-style:none;padding:0;margin:4px 0 14px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.guide-stages li{display:flex;gap:9px;padding:10px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e;font-size:12px;line-height:1.45}
.guide-stages b{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;background:#26252e;color:#c9bfff;font-size:11px}
.guide-stages strong{display:block;color:#ededf1;font-size:12.5px}
.guide-callout{padding:11px 14px;border:1px solid #6b5a2a;border-radius:9px;background:#221f16;color:#e6dcc0}
.guide-choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin:4px 0 14px;font-size:12.5px}
.guide-choices>span{display:flex;flex-direction:column;align-items:flex-start;gap:5px;padding:10px 12px;border:1px solid #34343c;border-radius:9px;background:#1a1a1e}
.guide-agents{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:6px 18px;margin:4px 0 14px}
.guide-agents div{padding:6px 0;border-bottom:1px solid #26262b}.guide-agents dt{color:#ededf1;font-weight:700;font-size:12.5px}.guide-agents dd{margin:0;font-size:12.5px;color:#aaaab4}
.guide-steps{margin:4px 0 12px;padding-left:20px;max-width:780px}.guide-steps li{margin-bottom:6px}.guide-steps b{color:#ededf1}
@media(max-width:860px){.guide{grid-template-columns:1fr}.guide-nav{position:static;flex-direction:row;flex-wrap:wrap;min-height:0;border-right:0;border-bottom:1px solid #2c2c33}.guide-body{padding:18px 16px 60px}.guide-stages{grid-template-columns:1fr}}
</style>
