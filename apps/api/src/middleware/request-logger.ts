import { randomUUID } from "node:crypto";
import { type Options, pinoHttp, stdSerializers } from "pino-http";

/**
 * What the request log may hold: method, path, status, timing and the request
 * id. Never a session id, a password, or a search term.
 */
export const logOptions: Options = {
  genReqId: (_req, res) => {
    const id = randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  serializers: {
    // The path without its query string: `?q=` holds names, emails and phone
    // numbers people searched for, which are personal data.
    req(req) {
      const serialized = stdSerializers.req(req);
      return {
        id: serialized.id,
        method: serialized.method,
        url: serialized.url.split("?")[0],
        headers: serialized.headers,
      };
    },
  },
  redact: {
    paths: [
      "req.headers.cookie",
      "req.headers.authorization",
      'res.headers["set-cookie"]', // the session id on sign-in and sign-up
      "err.body", // body-parser attaches the raw text of a bad JSON body
    ],
    censor: "[redacted]",
  },
  enabled: process.env["NODE_ENV"] !== "test",
};

export const requestLogger = pinoHttp(logOptions);
