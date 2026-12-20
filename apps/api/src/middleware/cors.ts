import corsMiddleware from "cors";
import { config } from "../config.js";

export const cors = corsMiddleware({
  origin: config.appOrigin,
  credentials: true,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "If-Match"],
  maxAge: 600,
  optionsSuccessStatus: 204,
});
