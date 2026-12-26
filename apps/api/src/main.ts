import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { SHARED_PACKAGE_NAME } from "@app/shared";
import { AppModule } from "./app.module.js";
import type { Env } from "./config/env.schema.js";
import { setupSession } from "./session/setup-session.js";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix("api");
  app.enableShutdownHooks();
  setupSession(app);
  console.log(`Linked workspace package: ${SHARED_PACKAGE_NAME}`);
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  await app.listen(config.get("PORT", { infer: true }));
}
await bootstrap();
