<script setup>
// A pop-up's filters: a quick choice (one of them) and a group of checkboxes for each column (any number of them).
// quick: [value, label, count]. groups: [label, [[value, count, colour]], key], where key is the label if left out.
defineProps({filters:{type:Object,required:true},name:{type:String,required:true},quick:{type:Array,default:null},groups:{type:Array,required:true}})
</script>
<template>
  <fieldset v-if="quick" class="filter-set"><legend>Quick filters</legend><label v-for="[value,label,count] in quick" :key="value"><input type="radio" :name="name+'-quick-filter'" :checked="filters.draft.quick===value" @change="filters.draft.quick=value"/><span class="fg-name">{{label}}</span><span v-if="count!==undefined" class="fg-count">{{count}}</span></label></fieldset>
  <template v-for="[label,options,key=label] in groups" :key="label"><fieldset v-if="options.length" class="filter-set"><legend>{{label}}</legend><label v-for="[value,count,colour] in options" :key="value"><input type="checkbox" :checked="!!filters.draft.picks[key]?.includes(value)" @change="filters.toggle(key,value)"/><i v-if="colour" class="fg-dot" :style="{background:colour}"></i><span class="fg-name">{{value}}</span><span v-if="count!==undefined" class="fg-count">{{count}}</span></label></fieldset></template>
</template>
<style scoped>
.fg-name{flex:1;min-width:0}.fg-count{color:#a4a4af;font-size:12px}.fg-dot{flex:none;width:8px;height:8px;border-radius:50%}
</style>
