import { NestFactory } from '@nestjs/core';
import { SHARED_PACKAGE_NAME } from '@app/shared';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  console.log(`Linked workspace package: ${SHARED_PACKAGE_NAME}`);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
