import {reactive,ref,watch} from 'vue'

// A list's filters. The pop-up (PagePanel.vue) changes a draft, and the list follows `applied`, which only changes
// when the user presses Show. Closing the pop-up any other way leaves the list as it was.
// quick: one choice, `first` when nothing is picked. picks: {group: [values]}. search: only on lists that have it here.
const blank=quick=>({quick,picks:{},search:''})
const copy=s=>({quick:s.quick,picks:Object.fromEntries(Object.entries(s.picks).map(([k,v])=>[k,[...v]])),search:s.search})
const countOf=(s,first)=>Object.values(s.picks).reduce((n,v)=>n+v.length,0)+(s.quick===first?0:1)+(s.search.trim()?1:0)
// A row stays when it has any of the values picked in a group. Every group with a pick has to match.
export const picked=(state,group,values)=>{const picks=state.picks[group];return !picks?.length||values.some(v=>picks.includes(v))}

export function useFilters(first){
  const applied=ref(blank(first)),draft=ref(blank(first)),open=ref(false)
  watch(open,on=>{if(on)draft.value=copy(applied.value)},{flush:'sync'})
  return reactive({applied,draft,open,
    get on(){return countOf(applied.value,first)},
    get draftOn(){return countOf(draft.value,first)},
    toggle(group,value){const now=draft.value.picks[group]||[];draft.value.picks[group]=now.includes(value)?now.filter(v=>v!==value):[...now,value]},
    clearDraft(){draft.value=blank(first)},
    apply(){applied.value=copy(draft.value);open.value=false},
    // Filters the page sets itself, such as one goal's proposals. Nothing given clears them all.
    set(state={}){applied.value={...blank(first),...state}}})
}
