import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { createApp } from "vue";
import { createWebHistory } from "vue-router";
import App from "./App.vue";
import { createAppRouter } from "./router";
import "./styles.css";

const queryClient = new QueryClient();
const router = createAppRouter(createWebHistory(), queryClient);

const app = createApp(App);
app.use(VueQueryPlugin, { queryClient });
app.use(router);

// Wait for the first route (and its session check) so the shell never flashes
// for a signed-out visitor.
void router.isReady().then(() => app.mount("#app"));
