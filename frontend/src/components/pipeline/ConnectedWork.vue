<script setup>
// The goal, item, decisions, documents and artifacts around one record, in the lane colours of the Knowledge graphs.
// Every card opens its record. On phones each lane is a group that starts closed.
import {computed,ref,watch} from 'vue'
import {PhArrowClockwise,PhArrowUpRight} from '@phosphor-icons/vue'
import {safeLink} from '../../features/api'
import {statusTone} from '../../features/statusTone'
import {links,linksState,refreshLinks} from '../../composables/useLinks'
import {isMobile} from '../../composables/useMobile'
import BaseButton from '../ui/BaseButton.vue'
import PhoneGroup from '../mobile/PhoneGroup.vue'
import PhoneRow from '../mobile/PhoneRow.vue'
const props=defineProps({kind:{type:String,required:true},id:{type:[String,Number],required:true},disabled:Boolean})
const emit=defineEmits(['open'])
const FIRST=3,all=ref({})
watch(()=>props.kind+props.id,()=>{all.value={}})
const lanes=computed(()=>links.value?.lanes(props.kind,props.id)||[])
const shown=lane=>all.value[lane.type]?lane.cards:lane.cards.slice(0,FIRST)
const EMPTY={goal:'No goal linked',item:'Not in the Pipeline',decision:'No decisions yet',document:'No documents yet',page:'No artifacts yet'}
</script>
<template>
  <section class="linked" aria-label="Connected work">
    <h3 v-if="isMobile" class="ph-h">Connected work</h3>
    <p v-if="linksState==='loading'" class="linked-note" role="status">Finding connected work…</p>
    <p v-else-if="linksState==='failed'" class="linked-note" role="status">Connected work could not load. <BaseButton @click="refreshLinks({fresh:true})"><PhArrowClockwise :size="14" aria-hidden="true"/>Try again</BaseButton></p>
    <template v-else-if="isMobile"><PhoneGroup v-for="lane in lanes.filter(l=>l.cards.some(c=>!c.here))" :key="lane.type" v-slot="{item:c}" :name="lane.label" :items="lane.cards"><PhoneRow :title="c.title" :detail="c.here ? c.sub+', you are here' : c.sub" :badge="c.status" :tone="statusTone(c.status)" :still="c.here || disabled || c.type==='page' && !safeLink(c.url)" :href="c.type==='page' ? safeLink(c.url) : ''" @click="!c.here && c.type!=='page' && !disabled && emit('open',c)"/></PhoneGroup></template>
    <div v-else class="linked-lanes">
      <div v-for="lane in lanes" :key="lane.type" class="linked-lane" :class="'is-'+lane.type">
        <h3>{{lane.label}} <small v-if="lane.cards.length">{{lane.cards.length}}</small></h3>
        <p v-if="!lane.cards.length">{{EMPTY[lane.type]}}</p>
        <component :is="c.type==='page' && safeLink(c.url) ? 'a' : 'button'" v-for="c in shown(lane)" :key="c.id" class="linked-card" :class="{here:c.here}" :type="c.type==='page' && safeLink(c.url) ? undefined : 'button'"
          :href="c.type==='page' && safeLink(c.url) || undefined" :target="c.type==='page' ? '_blank' : undefined" :rel="c.type==='page' ? 'noopener' : undefined" :disabled="c.type!=='page' && (c.here || disabled) || undefined" :aria-current="c.here ? 'true' : undefined" :title="c.title" @click="c.type!=='page' && emit('open',c)">
          <span class="linked-sub">{{c.sub}}<template v-if="c.here"> · you are here</template><PhArrowUpRight v-if="c.type==='page'" :size="12" aria-hidden="true"/></span><b>{{c.title}}</b><span v-if="c.status" class="linked-status"><i :class="'tone-'+statusTone(c.status)" aria-hidden="true"></i>{{c.status}}</span></component>
        <button v-if="lane.cards.length>FIRST" type="button" class="linked-more" :aria-expanded="!!all[lane.type]" @click="all[lane.type]=!all[lane.type]">{{all[lane.type] ? 'Show fewer' : (lane.cards.length-FIRST)+' more'}}</button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.linked{margin-top:18px}
.linked-note{display:flex;align-items:center;gap:10px;margin:0;padding:12px 0;color:#aaaab4;font-size:13px}
.linked-lanes{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid #4a5056;border-radius:8px;overflow:hidden}
.linked-lane{min-width:0;padding:10px;border-left:1px solid #4a5056}.linked-lane:first-child{border-left:0}
.is-goal{background:var(--lane-goal)}.is-item{background:var(--lane-item)}.is-decision{background:var(--lane-decision)}.is-document{background:var(--lane-document)}.is-page{background:var(--lane-page)}
.linked-lane h3{display:flex;justify-content:space-between;margin:0 0 8px;color:#fff;font-family:inherit;font-size:13px;letter-spacing:0}.linked-lane h3 small{color:var(--lane-card-sub)}
.linked-lane p{margin:0;color:#dfe6eb;font-size:12px}
.linked-card{display:flex;flex-direction:column;gap:3px;width:100%;margin-bottom:6px;padding:8px 10px;border:1px solid var(--lane-card-line);border-radius:6px;background:var(--lane-card);color:var(--lane-card-text);text-align:left;text-decoration:none}
.linked-card:last-child{margin-bottom:0}
.linked-card:not(:disabled):hover{border-color:#fff;background:#3f4a52}.linked-card:disabled{opacity:1;cursor:default}
.linked-card.here{border:2px solid #fff;padding:7px 9px}
.linked-card b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;font-weight:600;line-height:1.35;overflow-wrap:anywhere}
.linked-sub{display:flex;align-items:center;gap:4px;color:var(--lane-card-sub);font-size:11.5px}
.linked-status{display:flex;align-items:center;gap:6px;color:var(--lane-card-sub);font-size:12px}.linked-status i{width:9px;height:9px;border-radius:2px}
.linked-more{width:100%;padding:5px;border:0;background:none;color:#fff;font-size:12px;font-weight:600;text-decoration:underline;text-underline-offset:3px}
@media(max-width:1080px){.linked-lanes{overflow-x:auto;grid-template-columns:repeat(5,minmax(170px,1fr))}}
</style>
