import type { NestExpressApplication } from "@nestjs/platform-express";
import { setupSession } from "./session/setup-session.js";

export function configureApp(app: NestExpressApplication) {
  app.setGlobalPrefix("api");
  setupSession(app);
}
