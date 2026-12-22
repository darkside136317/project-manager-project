import { createApp } from "vue";
import App from "./App.vue";
import { initPrefs } from "./lib/prefs.js";
import { createAppRouter } from "./router.js";
import { startSync } from "./lib/sync.js";
import { registerServiceWorker } from "./lib/pwa.js";
import "./styles/font.css";
import "./styles/tokens.css";
import "./styles/app.css";

initPrefs();
createApp(App).use(createAppRouter()).mount("#app");
startSync();
registerServiceWorker();
