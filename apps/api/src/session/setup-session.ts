import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { RedisStore } from "connect-redis";
import session from "express-session";
import type { Env } from "../config/env.schema.js";
import { RedisService } from "../redis/redis.service.js";

declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

export const SESSION_COOKIE_NAME = "sid";
export const SESSION_COOKIE_PATH = "/";

export function setupSession(app: NestExpressApplication) {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const redis = app.get(RedisService);

  const isBehindProxy = config.get("TRUST_PROXY", { infer: true });

  if (isBehindProxy) {
    app.set("trust proxy", 1);
  }

  app.use(
    session({
      name: SESSION_COOKIE_NAME,
      secret: config.get("SESSION_SECRET", { infer: true }),
      store: new RedisStore({ client: redis.client }),
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        path: SESSION_COOKIE_PATH,
        httpOnly: true,
        sameSite: "lax",
        secure: config.get("COOKIE_SECURE", { infer: true }),
        maxAge: config.get("SESSION_TTL_SECONDS", { infer: true }) * 1000,
      },
    }),
  );
}
