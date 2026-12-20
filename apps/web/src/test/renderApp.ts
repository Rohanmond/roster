import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { render } from "@testing-library/vue";
import { createMemoryHistory } from "vue-router";
import App from "@/App.vue";
import { createAppRouter } from "@/router";

/** Renders the whole app at `path`, with a fresh cache and in-memory history. */
export async function renderApp(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createAppRouter(createMemoryHistory(), queryClient);
  await router.push(path);
  await router.isReady();

  const utils = render(App, {
    global: { plugins: [router, [VueQueryPlugin, { queryClient }]] },
  });
  return { ...utils, router, queryClient };
}
