<script setup>
import {Fragment,computed,nextTick,onBeforeUnmount,ref,useId,useSlots} from 'vue'
import {PhCaretDown,PhCheck} from '@phosphor-icons/vue'
// Options are written as <option> elements in the slot, as for a native select.
// Touch devices keep the platform picker; elsewhere the menu below is used.
const model = defineModel({default:''})
const props = defineProps({label:{type:String,required:true},required:Boolean,disabled:Boolean})
const emit = defineEmits(['change'])
const slots = useSlots()
const id = useId()
const native = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false
const open = ref(false), active = ref(-1), above = ref(false), room = ref(280)
const trigger = ref(null), list = ref(null), root = ref(null)
const text = children => typeof children === 'string' ? children : Array.isArray(children) ? children.map(c => text(c?.children ?? c)).join('') : ''
function flatten(nodes, out = []) {
  for (const node of nodes || []) {
    if (node?.type === Fragment || Array.isArray(node?.children) && node.type !== 'option') flatten(node.children, out)
    else if (node?.type === 'option') {
      const label = text(node.children).trim()
      const p = node.props || {}
      out.push({value:p.value ?? label, label, disabled:p.disabled === '' || p.disabled === true})
    }
  }
  return out
}
const options = computed(() => flatten(slots.default?.()))
const selected = computed(() => options.value.find(o => String(o.value) === String(model.value)))
const enabledIndexes = computed(() => options.value.map((o,i) => o.disabled ? -1 : i).filter(i => i >= 0))
function onOutside(event) { if (!root.value?.contains(event.target)) close(false) }
// The part of the screen the menu can use. A panel or form that scrolls would cut off whatever is outside it.
function bounds() {
  let top = 0, bottom = innerHeight
  for (let el = root.value.parentElement; el && el !== document.body; el = el.parentElement) {
    if (getComputedStyle(el).overflowY === 'visible') continue
    const box = el.getBoundingClientRect()
    top = Math.max(top, box.top); bottom = Math.min(bottom, box.bottom)
  }
  return {top, bottom}
}
async function show(start) {
  if (props.disabled || open.value) return
  const rect = trigger.value.getBoundingClientRect()
  const {top, bottom} = bounds(), over = rect.top - top, under = bottom - rect.bottom
  above.value = under < 260 && over > under
  room.value = Math.max(120, Math.min(280, (above.value ? over : under) - 14))
  const current = options.value.findIndex(o => String(o.value) === String(model.value) && !o.disabled)
  active.value = start === 'last' ? enabledIndexes.value.at(-1) ?? -1 : current >= 0 ? current : enabledIndexes.value[0] ?? -1
  open.value = true
  document.addEventListener('pointerdown', onOutside, true)
  await nextTick(); list.value?.focus(); scrollActive()
}
function close(refocus = true) {
  open.value = false
  document.removeEventListener('pointerdown', onOutside, true)
  if (refocus) trigger.value?.focus()
}
function choose(index) {
  const option = options.value[index]
  if (!option || option.disabled) return
  const changed = String(option.value) !== String(model.value)
  model.value = option.value
  close()
  if (changed) emit('change', {target:{value:option.value}})
}
function move(step) {
  const list = enabledIndexes.value
  if (!list.length) return
  const at = list.indexOf(active.value)
  active.value = list[Math.min(list.length - 1, Math.max(0, at < 0 ? 0 : at + step))]
  scrollActive()
}
function scrollActive() { nextTick(() => list.value?.querySelector('.is-active')?.scrollIntoView({block:'nearest'})) }
let typed = '', typedAt = 0
function typeAhead(key) {
  typed = Date.now() - typedAt > 700 ? key : typed + key; typedAt = Date.now()
  const found = enabledIndexes.value.find(i => options.value[i].label.toLowerCase().startsWith(typed.toLowerCase()))
  if (found !== undefined) { active.value = found; scrollActive() }
}
function onTriggerKey(event) {
  if (['ArrowDown','ArrowUp','Enter',' '].includes(event.key)) { event.preventDefault(); show(event.key === 'ArrowUp' ? 'last' : undefined) }
}
function onListKey(event) {
  const keys = {ArrowDown:() => move(1), ArrowUp:() => move(-1), Home:() => { active.value = enabledIndexes.value[0]; scrollActive() },
    End:() => { active.value = enabledIndexes.value.at(-1); scrollActive() }, Enter:() => choose(active.value), ' ':() => choose(active.value), Escape:() => close()}
  if (keys[event.key]) { event.preventDefault(); keys[event.key]() }
  else if (event.key === 'Tab') close(false)
  else if (event.key.length === 1 && !event.metaKey && !event.ctrlKey) typeAhead(event.key)
}
function onFocusOut(event) { if (open.value && !root.value?.contains(event.relatedTarget)) close(false) }
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside, true))
</script>
<template>
  <label v-if="native" class="select-field"><span class="select-label">{{label}}</span><span class="select-wrap"><select v-model="model" :aria-label="label" :required="required" :disabled="disabled" @change="emit('change', $event)"><slot /></select></span></label>
  <div v-else ref="root" class="select-field select-field--custom" :class="{'is-open':open}" @focusout="onFocusOut">
    <span :id="id+'-label'" class="select-label">{{label}}</span>
    <span class="select-wrap">
      <button ref="trigger" type="button" class="select-trigger" :class="{'is-placeholder':!model && (!selected || selected.value==='')}" :disabled="disabled"
        aria-haspopup="listbox" :aria-expanded="open" :aria-controls="id+'-list'" :aria-labelledby="id+'-label '+id+'-value'"
        @click="open ? close() : show()" @keydown="onTriggerKey"><span :id="id+'-value'" class="select-value">{{selected?.label || model || 'Choose…'}}</span><PhCaretDown class="select-caret" :size="14" aria-hidden="true"/></button>
      <input class="select-proxy" tabindex="-1" aria-hidden="true" :value="model ?? ''" :required="required" :disabled="disabled" @invalid="trigger?.focus()" @focus="trigger?.focus()"/>
      <ul v-if="open" :id="id+'-list'" ref="list" class="select-menu" :class="{'is-above':above}" :style="{maxHeight:room+'px'}" role="listbox" tabindex="-1" :aria-labelledby="id+'-label'"
        :aria-activedescendant="active>=0 ? id+'-opt-'+active : undefined" @keydown="onListKey">
        <li v-for="(o,i) in options" :id="id+'-opt-'+i" :key="i+':'+o.value" role="option" :aria-selected="String(o.value)===String(model)" :aria-disabled="o.disabled || undefined"
          :class="{'is-active':i===active,'is-selected':String(o.value)===String(model),'is-disabled':o.disabled}"
          @pointermove="!o.disabled && (active=i)" @click="choose(i)"><span>{{o.label}}</span><PhCheck v-if="String(o.value)===String(model)" :size="14" aria-hidden="true"/></li>
      </ul>
    </span>
  </div>
</template>
