import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createClient } from "redis";
import type { Env } from "../config/env.schema.js";

const FIRST_RECONNECT_DELAY_MS = 50;
const MAX_RECONNECT_DELAY_MS = 2000;

@Injectable()
export class RedisService implements OnModuleInit, OnApplicationShutdown {
  readonly client: ReturnType<typeof createClient>;

  private readonly logger = new Logger(RedisService.name);
  private hasConnected = false;

  constructor(config: ConfigService<Env, true>) {
    this.client = createClient({
      url: config.get("REDIS_URL", { infer: true }),
      socket: { reconnectStrategy: (retries) => this.getReconnectDelay(retries) },
    });

    this.client.on("error", (error) => this.logger.error("Redis connection error", error));
    this.client.on("ready", () => this.logger.log("Connected to Redis"));
  }

  async onModuleInit() {
    try {
      await this.client.connect();
    } catch (error) {
      throw new Error("Could not connect to Redis, check REDIS_URL", { cause: error });
    }

    this.hasConnected = true;
  }

  async onApplicationShutdown() {
    if (this.client.isReady) {
      await this.client.close();
    } else if (this.client.isOpen) {
      this.client.destroy();
    }
  }

  private getReconnectDelay(retries: number): number | false {
    if (!this.hasConnected) {
      return false;
    }

    const delay = FIRST_RECONNECT_DELAY_MS * 2 ** retries;
    return Math.min(delay, MAX_RECONNECT_DELAY_MS);
  }
}
