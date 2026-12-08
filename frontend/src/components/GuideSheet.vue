<script setup>
// A small picture of a Google Sheet for the Guide, drawn from example rows. A cell is a value, or
// [value, tone] to show it as a coloured dropdown chip.
defineProps({sheet:{type:Object,required:true},caption:{type:String,default:''},linkColumn:{type:Number,default:-1}})
const COLS='ABCDEFGHIJ'
const cell=v=>Array.isArray(v)?v:[v,'']
</script>

<template>
  <figure class="sheet">
    <div class="sheet-grid" :style="{gridTemplateColumns:'34px repeat('+sheet.head.length+',minmax(80px,auto))'}">
      <span class="sh-corner"></span><span v-for="(h,i) in sheet.head" :key="'c'+i" class="sh-col">{{COLS[i]}}</span>
      <span class="sh-row">1</span><span v-for="h in sheet.head" :key="h" class="sh-head">{{h}}</span>
      <template v-for="(r,ri) in sheet.rows" :key="ri"><span class="sh-row">{{ri+2}}</span><span v-for="(v,ci) in r" :key="ci" class="sh-cell" :class="{link:ci===linkColumn}"><i v-if="cell(v)[1]" class="sh-pill" :class="cell(v)[1]">{{cell(v)[0]}}</i><template v-else>{{v}}</template></span></template>
    </div>
    <div class="sheet-tabs"><span v-for="(t,i) in sheet.tabs" :key="t" :class="{on:i===(sheet.active||0)}">{{t}}</span></div>
    <figcaption v-if="caption">{{caption}}</figcaption>
  </figure>
</template>

<style scoped>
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
figcaption{padding:6px 10px;background:#fafafa;color:#5f6368;font-size:11px;border-top:1px solid #eee}
</style>
