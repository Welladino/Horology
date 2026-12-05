<script setup>
import {ref} from 'vue'
import {safeLink} from '../features/api'
const hostname = url => new URL(url).hostname
const props = defineProps({record:Object, busy:Boolean})
const emit = defineEmits(['save'])
const action = ref(''), option = ref(''), wording = ref(''), note = ref('')
function choose() {
  wording.value = props.record.options.find(o => o.code === option.value)?.context ||
    (option.value === 'PROPOSAL' ? props.record.proposal : '')
}
function save() {
  emit('save',{decisionId:props.record.id,version:props.record.version,action:action.value,
    optionCode:option.value,wording:wording.value,note:note.value})
}
</script>
<template>
  <h2>{{record.question}}</h2><p>{{record.proposal}}</p>
  <h3>Reason</h3><p>{{record.reason}}</p>
  <ul v-if="record.links?.length"><li v-for="url in record.links.filter(safeLink)" :key="url"><a :href="url" target="_blank" rel="noopener">Evidence · {{hostname(url)}}</a></li></ul>
  <form v-if="record.editable" @submit.prevent="save">
    <fieldset :disabled="busy"><legend>Your decision</legend>
      <label>Outcome<select v-model="action" required><option disabled value="">Choose an outcome</option>
        <option v-for="v in ['accepted','rework','parked','rejected']" :key="v">{{v}}</option></select></label>
      <template v-if="action==='accepted'">
        <label>Option<select aria-label="Option" required v-model="option" @change="choose"><option disabled value="">Choose an option</option>
          <option v-for="o in record.options" :value="o.code" :key="o.code">{{o.code}} · {{o.context}}{{o.recommended ? ' (recommended)' : ''}}</option>
          <option v-if="!record.options.length" value="PROPOSAL">Proposal</option><option value="OTHER">Another option</option></select></label>
        <label>Decision wording<textarea v-model="wording" required minlength="12" maxlength="4000"></textarea></label>
      </template>
      <label>{{action==='rework' ? 'Rework instructions' : 'Reason or note'}}<textarea v-model="note" maxlength="3000"
        :required="action !== 'accepted' || option==='OTHER' || record.options.some(o=>o.code===option && !o.recommended)"></textarea></label>
      <button class="primary">Save decision</button>
    </fieldset>
  </form>
</template>
