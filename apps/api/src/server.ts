import { buildApp } from "./app.js";
import { config } from "./config.js";

buildApp().listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
