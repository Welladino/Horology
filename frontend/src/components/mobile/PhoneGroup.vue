<script setup>
// A foldable group of rows on phones. It always starts closed. `force` holds it open while a search is
// on. A page that remembers its groups passes `open` and handles `toggle`; otherwise the group does.
import {computed,ref} from 'vue'
import {PhCaretRight} from '@phosphor-icons/vue'
import BaseButton from '../ui/BaseButton.vue'
const props=defineProps({name:{type:String,required:true},items:{type:Array,required:true},open:{type:Boolean,default:undefined},force:Boolean,step:{type:Number,default:20}})
const emit=defineEmits(['toggle'])
const own=ref(false),limit=ref(props.step)
const shown=computed(()=>props.force||(props.open??own.value))
function toggle(){own.value=!own.value;limit.value=props.step;emit('toggle')}
</script>
<template>
  <section class="ph-group">
    <button type="button" class="ph-group-head" :aria-expanded="shown" @click="toggle"><PhCaretRight :size="16" :class="{'is-open':shown}" aria-hidden="true"/><span>{{name}}</span><span class="ph-count">{{items.length}}</span></button>
    <div v-if="shown" class="ph-group-rows">
      <template v-for="(item,i) in items.slice(0,limit)" :key="i"><slot :item="item"/></template>
      <BaseButton v-if="items.length>limit" class="ph-more" @click="limit+=step">Show more, {{items.length-limit}} left</BaseButton>
    </div>
  </section>
</template>
