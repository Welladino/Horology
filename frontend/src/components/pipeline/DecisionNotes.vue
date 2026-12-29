<script setup>
// The wording and the reason of a review. They sit in the review panel, or under the options when a decision is revised on its page.
defineProps({accepting:Boolean,noteLabel:String,noteRequired:Boolean,showNote:Boolean,warn:{type:String,default:''},disabled:Boolean})
const wording=defineModel('wording',{default:''}),note=defineModel('note',{default:''})
</script>
<template>
  <template v-if="accepting">
    <label class="panel-field">Decision wording<textarea v-model="wording" form="decision-form" required minlength="12" maxlength="4000" :disabled="disabled" placeholder="What has been decided, in words the agents will follow."></textarea></label>
    <p v-if="warn" class="panel-hint panel-hint--attention">{{warn}}</p>
  </template>
  <slot/>
  <label v-if="showNote" class="panel-field"><span>{{noteLabel}}<span v-if="!noteRequired" class="optional"> · optional</span></span><textarea v-model="note" form="decision-form" maxlength="3000" :disabled="disabled" :required="noteRequired"></textarea></label>
</template>
