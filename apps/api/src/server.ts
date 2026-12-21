import { Pool } from "pg";
import { buildApp } from "./app.js";
import { config } from "./config.js";

const pool = new Pool({ connectionString: config.databaseUrl() });

buildApp(pool, { webDist: config.webDist }).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
