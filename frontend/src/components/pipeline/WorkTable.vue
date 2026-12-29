<script setup>
// The Pipeline and Decisions lists on wider screens: a group for each status, with the column headings inside it.
// A row opens in the side panel. With the panel open, the columns it already covers are left out.
// Status, Agent and Agent status are chips that open a menu. Goal, item and "Awaiting decision" cells open what they name.
import {computed,onBeforeUnmount,ref} from 'vue'
import {PhArrowDown,PhArrowUp,PhBrowser,PhCaretDown,PhCaretRight,PhFileText,PhScales} from '@phosphor-icons/vue'
import {statusTone} from '../../features/statusTone'
import {links} from '../../composables/useLinks'
import BaseButton from '../ui/BaseButton.vue'
const props=defineProps({area:{type:String,required:true},groups:{type:Array,required:true},open:{type:Function,required:true},limits:{type:Object,required:true},saving:{type:Object,default:()=>({})},selected:{type:String,default:''}})
const emit=defineEmits(['pick','toggle','more','record','goal','change'])
const STEP=15
const change=(row,kind,event)=>emit('change',row,[kind],event.currentTarget.getBoundingClientRect())
const pipeline=computed(()=>props.area==='Pipeline')
const narrow=computed(()=>!!props.selected)
// On a small laptop there is no room for the date beside the panel either.
const small=globalThis.matchMedia('(max-width:1270px)'),isSmall=ref(small.matches),resized=()=>{isSmall.value=small.matches}
small.addEventListener('change',resized);onBeforeUnmount(()=>small.removeEventListener('change',resized))
const tight=computed(()=>narrow.value&&isSmall.value)
const hasCreated=computed(()=>!narrow.value&&props.groups.some(([,rows])=>rows.some(r=>r.Created)))
// Each column: heading, and what it sorts by when it can be sorted.
const columns=computed(()=>pipeline.value?[['ID','id'],['Item','title'],['Status'],['Agent'],['Agent status'],...(narrow.value?[]:[['Goal'],['Linked']]),...(tight.value?[]:[['Updated','updated']]),...(hasCreated.value?[['Created','created']]:[])]:[['ID','id'],['Decision','title'],['Status'],['Item'],...(narrow.value?[]:[['Goal'],['Documents']]),...(tight.value?[]:[['Date','updated']])])
// Fixed widths, so the columns stay put when a group opens or closes. The first column takes the rest.
const WIDTHS={ID:86,Status:160,Agent:152,'Agent status':135,Goal:175,Linked:130,Updated:105,Created:105,Documents:110,Date:110}
const widthOf=label=>{const w=label==='Item'&&!pipeline.value?300:WIDTHS[label];return w?{width:w+'px'}:undefined}
const sort=ref({by:'updated',down:true})
const sortBy=by=>{sort.value={by,down:sort.value.by===by?!sort.value.down:!['title','id'].includes(by)}}
const day=v=>{const m=String(v||'').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?+m[3]*10000+ +m[2]*100+ +m[1]:Number(String(v||'').slice(0,10).replace(/-/g,''))||0}
const id=r=>String(r.ID||r.id)
const title=r=>pipeline.value?r.Title||'Untitled':r.question||r.title
const value={title,id:r=>Number(id(r))||0,updated:r=>day(r.Updated||r.date),created:r=>day(r.Created)}
function sorted(rows){const {by,down}=sort.value,of=value[by];return [...rows].sort((a,b)=>{const x=of(a),y=of(b);return (typeof x==='string'?x.localeCompare(y):x-y)*(down?-1:1)})}
const status=r=>r.Status||r.status||'Proposed'
// The chips that open a menu: [field, text, colour]. A chip with no colour has an outline. Awaiting decision opens its decision instead.
const picks=r=>{const agent=r['Agent type'],run=r['Agent status']||'No action'
  return [...(r.Status==='Awaiting decision'&&r['Current decision ID']?[]:[['Status',status(r),statusTone(status(r))]]),
    ['Agent type',!agent||agent==='Unassigned'?'No agent':agent,''],['Agent status',run,['Ready','Plan'].includes(run)?'active':'']]}
const linked=r=>links.value?.item(pipeline.value?r.ID:r.pipelineId)
const itemTitle=r=>links.value?.node('item:'+r.pipelineId)?.label||r.title
const sub=r=>pipeline.value?[r.Domain,r.Entity,r.Type]:[r.domain,r.entity,r.stage]
const counts=r=>{const l=linked(r);return l?[[PhScales,l.decisions.length,'decision'],[PhFileText,l.documents.length,'document'],[PhBrowser,l.pages.length,'page']]:[]}
</script>
<template>
  <div class="wt-wrap"><table class="wt" :class="{'is-narrow':narrow,'is-tight':tight}">
    <colgroup><col v-for="[label] in columns" :key="label" :style="widthOf(label)"/></colgroup>
    <tbody v-for="([name,rows],index) in groups" :key="name">
      <tr v-if="index" class="wt-gap" aria-hidden="true"><td :colspan="columns.length"></td></tr>
      <tr class="wt-group"><th :colspan="columns.length" scope="rowgroup"><button type="button" :aria-expanded="open(name)" @click="emit('toggle',name)"><PhCaretRight :size="14" weight="bold" aria-hidden="true"/><b class="wt-chip" :class="'tone-'+statusTone(name)">{{name}}</b><span>{{rows.length}}</span></button></th></tr>
      <template v-if="open(name)"><tr class="wt-head"><th v-for="[label,by] in columns" :key="label" scope="col" :aria-sort="by && sort.by===by ? (sort.down ? 'descending' : 'ascending') : undefined"><button v-if="by" type="button" @click="sortBy(by)">{{label}}<component :is="sort.down ? PhArrowDown : PhArrowUp" v-if="sort.by===by" :size="12" aria-hidden="true"/></button><template v-else>{{label}}</template></th></tr>
      <tr v-for="r in sorted(rows).slice(0,limits[name]||STEP)" :key="id(r)" class="wt-row" :class="{sel:selected===id(r)}" @click="emit('pick',id(r))">
        <td class="wt-id">#{{id(r)}}</td>
        <td class="wt-main"><button type="button" class="wt-title" @click.stop="emit('pick',id(r))">{{title(r)}}</button><span class="wt-sub">{{sub(r).filter(Boolean).join(' · ')}}<b v-if="r.waitingOn?.length"> · Waiting on #{{r.waitingOn.join(', #')}}</b></span></td>
        <td v-if="pipeline && r.Status==='Awaiting decision' && r['Current decision ID']" class="wt-pick"><button type="button" :title="'Review decision '+r['Current decision ID']" @click.stop="emit('record','Decisions',String(r['Current decision ID']))"><b class="wt-chip" :class="'tone-'+statusTone(status(r))">{{status(r)}}</b></button></td>
        <td v-else-if="!pipeline"><b class="wt-chip" :class="'tone-'+statusTone(status(r))">{{status(r)}}</b></td>
        <template v-if="pipeline"><td v-for="[kind,value,tone] in picks(r)" :key="kind" class="wt-pick"><button type="button" aria-haspopup="dialog" :aria-label="(kind==='Agent type' ? 'Agent' : kind)+' of '+title(r)+', '+value" :disabled="!!saving[r.ID]" @click.stop="change(r,kind,$event)"><b class="wt-chip" :class="tone ? 'tone-'+tone : 'is-plain'">{{saving[r.ID]===kind ? 'Saving…' : value}}<PhCaretDown :size="11" weight="bold" aria-hidden="true"/></b></button></td></template>
        <td v-if="!pipeline"><button v-if="r.pipelineId" type="button" class="wt-link" @click.stop="emit('record','Pipeline',String(r.pipelineId))">#{{r.pipelineId}} {{itemTitle(r)}}</button><template v-else>—</template></td>
        <td v-if="!narrow"><button v-if="linked(r)?.goal" type="button" class="wt-link" @click.stop="emit('goal',linked(r).goal.id)">{{linked(r).goal.name}}</button><template v-else>—</template></td>
        <template v-if="!narrow"><td v-if="pipeline"><span class="wt-counts"><span v-for="[icon,n,word] in counts(r)" :key="word" :class="{none:!n}" :title="n+' '+word+(n===1?'':'s')"><component :is="icon" :size="15" aria-hidden="true"/>{{n}}<span class="sr-only"> {{word}}{{n===1?'':'s'}}</span></span></span></td>
        <td v-else>{{linked(r)?.documents.length ?? '—'}}</td></template>
        <td v-if="!tight" class="wt-date">{{r.Updated || r.date || '—'}}</td><td v-if="pipeline && hasCreated" class="wt-date">{{r.Created || '—'}}</td>
      </tr>
      <tr v-if="rows.length>(limits[name]||STEP)" class="wt-more"><td :colspan="columns.length"><BaseButton @click="emit('more',name,(limits[name]||STEP)+STEP)">Show more, {{rows.length-(limits[name]||STEP)}} left</BaseButton></td></tr></template>
    </tbody>
  </table></div>
</template>
