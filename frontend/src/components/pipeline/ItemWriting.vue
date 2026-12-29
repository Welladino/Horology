<script setup>
// The text of a Pipeline item, on the left of the new item and edit forms. `changed` lists the fields to outline.
defineProps({fields:{type:Object,required:true},changed:{type:Array,default:()=>[]}})
</script>
<template>
  <label class="capture-field capture-title" :class="{'is-changed':changed.includes('Title')}"><span>Title</span><input v-model="fields.Title" required maxlength="240" autocomplete="off" placeholder="e.g. Evaluate the autumn collection"/></label>
  <label class="capture-field" :class="{'is-changed':changed.includes('Next step / Research question')}"><span>Next step or research question</span><textarea v-model="fields['Next step / Research question']" rows="7" maxlength="4000" placeholder="The question or step an agent should pick up."></textarea></label>
  <label class="capture-field" :class="{'is-changed':changed.includes('Summary / Why')}"><span>Summary and why</span><textarea v-model="fields['Summary / Why']" rows="7" maxlength="4000" placeholder="The context an agent or reviewer needs to understand this item."></textarea></label>
</template>
