<script setup>
// The site's own top bar, for the pages of /app/ outside the workspace: signing in and a script that is too old.
// The markup comes from pages.mjs at build time, so it is always the one the other pages have.
import '../../../top-bar.css'
const bar=__SITE_TOP_BAR__
</script>
<template><div class="site-top" v-html="bar"></div></template>
<style>
.site-top{display:contents}
</style>
