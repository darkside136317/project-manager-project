import { ref } from "vue";

// Title of the current screen for the top bar; a page that knows better than its route sets it. A page may also set
// the whole breadcrumb ([{ label, to? }], lib/nav.js trail() otherwise). The router clears both on every navigation.
export const pageTitle = ref("");
export const pageCrumbs = ref(null);
