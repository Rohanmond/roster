import corsMiddleware from "cors";
import { config } from "../config.js";

export const cors = corsMiddleware({
  origin: config.appOrigin,
  credentials: true,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "If-Match"],
  // Without this, a cross-origin page cannot read these headers, even with a 200.
  exposedHeaders: ["ETag", "X-Request-Id"],
  maxAge: 600,
  optionsSuccessStatus: 204,
});
