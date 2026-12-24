import {computed,ref,shallowRef,watch} from 'vue'

// Phones and narrow windows get the dock and bottom sheets. mobile.css uses the same width.
const query = globalThis.matchMedia?.('(max-width:850px)')
export const isMobile = ref(!!query?.matches)
query?.addEventListener?.('change', event => { isMobile.value = event.matches })

// The open bottom sheet, if any. Only one is open at a time; Workspace draws the backdrop behind it.
export const activeSheet = shallowRef(null)
const locked = computed(() => !!activeSheet.value)
watch(locked, value => { document.body.style.overflow = value ? 'hidden' : '' })

// The page's title and way back, set by its SecondaryBar and shown in the phone header.
export const pageBar = shallowRef(null)

// The dock's Search button shows the page's search field above its content, and hides and clears it again.
export const searchOpen = ref(false)
export const toggleSearch = () => { searchOpen.value = !searchOpen.value }
