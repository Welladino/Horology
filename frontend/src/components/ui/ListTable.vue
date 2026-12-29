<script setup>
// A grouped list for wider screens, shared by every list page except Pipeline and Decisions (WorkTable.vue), which can
// also sort. Each group has an arrow, a name or status chip and a count, with its column headings and rows inside it.
import {ref} from 'vue'
import {PhCaretRight} from '@phosphor-icons/vue'
import BaseButton from './BaseButton.vue'
// columns: [heading, width], where one column has no width and takes the rest. open: when the page keeps which groups
// are open itself. tone: a group's chip colour, or nothing for a plain name. still: rows that don't open anything.
const props=defineProps({groups:{type:Array,required:true},columns:{type:Array,required:true},rowKey:{type:Function,required:true},open:{type:Function,default:null},
  tone:{type:Function,default:()=>''},selected:{type:Function,default:()=>false},still:{type:Boolean,default:false},min:{type:Number,default:900},step:{type:Number,default:15}})
const emit=defineEmits(['toggle','pick'])
const closed=ref({}),limits=ref({})
const isOpen=name=>props.open?props.open(name):!closed.value[name]
const toggle=name=>{if(props.open)emit('toggle',name);else closed.value[name]=!closed.value[name]}
const limitOf=name=>limits.value[name]||props.step
</script>
<template>
  <div class="wt-wrap"><table class="wt" :style="{minWidth:min+'px'}">
    <colgroup><col v-for="[label,width] in columns" :key="label" :style="width ? {width:width+'px'} : undefined"/></colgroup>
    <tbody v-for="([name,rows],index) in groups" :key="name">
      <tr v-if="index" class="wt-gap" aria-hidden="true"><td :colspan="columns.length"></td></tr>
      <tr class="wt-group"><th :colspan="columns.length" scope="rowgroup"><button type="button" :aria-expanded="isOpen(name)" @click="toggle(name)"><PhCaretRight :size="14" weight="bold" aria-hidden="true"/><b :class="tone(name) && 'wt-chip tone-'+tone(name)">{{name}}</b><span>{{rows.length}}</span></button></th></tr>
      <template v-if="isOpen(name)"><tr class="wt-head"><th v-for="[label] in columns" :key="label" scope="col"><slot name="head" :label="label" :rows="rows">{{label}}</slot></th></tr>
      <tr v-for="row in rows.slice(0,limitOf(name))" :key="rowKey(row)" :class="{'wt-row':!still,sel:selected(row)}" @click="!still && emit('pick',row)"><slot :row="row"/></tr>
      <tr v-if="rows.length>limitOf(name)" class="wt-more"><td :colspan="columns.length"><BaseButton @click="limits[name]=limitOf(name)+step">Show more, {{rows.length-limitOf(name)}} left</BaseButton></td></tr></template>
    </tbody>
  </table></div>
</template>
