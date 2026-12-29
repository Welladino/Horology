<script setup>
// What a Pipeline item is and what it serves, as drop-downs in the side panel of the new item and edit forms.
// The slot sits between where it belongs and its goal. Without `domain`, the form shows Domain itself.
import {computed,onMounted,ref} from 'vue'
import {call} from '../../features/api'
import {loadGoals} from '../../features/goals'
import {goalKey} from '../../features/rows'
import SelectField from '../ui/SelectField.vue'
const props=defineProps({fields:{type:Object,required:true},choices:{type:Object,required:true},changed:{type:Array,default:()=>[]},domain:{type:Boolean,default:true}})
const is=key=>({'is-changed':props.changed.includes(key)})
const entities=computed(()=>props.choices.domains?.[props.fields.Domain]||[])
// Goals are picked by name. One that isn't in the Pipeline yet is added by its link.
const PASTE='paste',goals=ref(null),pasting=ref(false)
const goalOptions=computed(()=>{
  const now=props.fields['Goal link'],key=goalKey(now)
  const list=(goals.value||[]).filter(g=>g.state!=='done'||g.key===key).map(g=>[g.key===key?now:g.link,g.name])
  return now&&!list.some(([link])=>link===now)?[[now,now],...list]:list
})
function pickGoal(value){pasting.value=value===PASTE;if(!pasting.value)props.fields['Goal link']=value}
onMounted(async()=>{try{goals.value=(await loadGoals(call)).goals}catch(_){goals.value=[]}})
</script>
<template>
  <section class="choice-group"><span class="eyebrow">WHERE IT BELONGS</span>
    <SelectField v-if="domain" v-model="fields.Domain" label="Domain" required :class="is('Domain')" @change="fields.Entity=''"><option value="" disabled>Choose a domain</option><option v-for="v in Object.keys(choices.domains||{})" :key="v">{{v}}</option></SelectField>
    <SelectField v-model="fields.Entity" label="Entity" :class="is('Entity')"><option value="">No entity</option><option v-for="v in entities" :key="v">{{v}}</option></SelectField>
    <SelectField v-model="fields.Type" label="Work type" :class="is('Type')"><option value="">Not set</option><option v-for="v in choices.options?.Type||[]" :key="v">{{v}}</option></SelectField>
  </section>
  <slot/>
  <section class="choice-group"><span class="eyebrow">GOAL AND REMINDER</span>
    <SelectField :model-value="pasting ? PASTE : fields['Goal link']" label="Goal" :disabled="!goals" :class="is('Goal link')" @update:model-value="pickGoal"><option value="">No goal</option><option v-for="[link,name] in goalOptions" :key="link" :value="link">{{name}}</option><option :value="PASTE">Paste a link…</option></SelectField>
    <label v-if="pasting" class="capture-field" :class="is('Goal link')"><span>Goal link</span><input v-model="fields['Goal link']" type="url" maxlength="2000" placeholder="https://"/></label>
    <label class="capture-field" :class="is('Revisit trigger')"><span>Revisit when</span><input v-model="fields['Revisit trigger']" maxlength="2000" placeholder="e.g. After the launch"/></label>
  </section>
</template>
