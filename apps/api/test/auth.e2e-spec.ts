import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import request, { type Response } from "supertest";
import { AppModule } from "../src/app.module.js";
import { configureApp } from "../src/configure-app.js";
import { PrismaService } from "../src/prisma/prisma.service.js";
import { RedisService } from "../src/redis/redis.service.js";

const credentials = { username: "user_1", password: "password" };

describe("Auth API", () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();

    app = moduleRef.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.init();
  });

  beforeEach(async () => {
    await app.get(PrismaService, { strict: false }).user.deleteMany();
    await app.get(RedisService, { strict: false }).client.flushDb();
  });

  afterAll(async () => {
    await app?.close();
  });

  function signUp(body: object = credentials) {
    return request(app.getHttpServer()).post("/api/auth/sign-up").send(body);
  }

  function signIn(body: object = credentials) {
    return request(app.getHttpServer()).post("/api/auth/sign-in").send(body);
  }

  function getMe(cookie: string) {
    return request(app.getHttpServer()).get("/api/user/me").set("Cookie", cookie);
  }

  describe("POST /api/auth/sign-up", () => {
    it("creates a user and sets the session cookie", async () => {
      const response = await signUp().expect(201);

      expect(response.body).toEqual({ username: "user_1" });

      const cookieAttributes = getSetCookie(response).split("; ");
      expect(cookieAttributes[0]).toMatch(/^sid=.+/);
      expect(cookieAttributes).toEqual(expect.arrayContaining(["HttpOnly", "SameSite=Lax"]));
    });

    it("returns 409 for a username that is already taken", async () => {
      await signUp().expect(201);

      const response = await signUp().expect(409);

      expect(response.body).toMatchObject({ statusCode: 409, error: "Conflict" });
    });

    it.each([
      ["a short username", { ...credentials, username: "ab" }],
      ["a username with capital letters", { ...credentials, username: "User_1" }],
      ["a short password", { ...credentials, password: "1234567" }],
      ["a missing password", { username: "user_1" }],
    ])("returns 400 for %s", async (_case, body) => {
      const response = await signUp(body).expect(400);

      expect(response.body).toMatchObject({ statusCode: 400, error: "Bad Request" });
    });
  });

  describe("POST /api/auth/sign-in", () => {
    it("gives the same 401 for a wrong password and an unknown user", async () => {
      await signUp().expect(201);

      const wrongPassword = await signIn({ ...credentials, password: "passwore" }).expect(401);
      const unknownUser = await signIn({ ...credentials, username: "user_2" }).expect(401);

      expect(wrongPassword.body.message).toEqual(expect.any(String));
      expect(unknownUser.body.message).toBe(wrongPassword.body.message);
    });

    it("issues a new session id and disables the old one", async () => {
      const oldCookie = getSessionCookie(await signUp().expect(201));
      await getMe(oldCookie).expect(200);

      const response = await signIn().set("Cookie", oldCookie).expect(200);
      const newCookie = getSessionCookie(response);

      expect(newCookie).not.toBe(oldCookie);
      await getMe(newCookie).expect(200);
      await getMe(oldCookie).expect(401);
    });
  });

  describe("GET /api/user/me", () => {
    it("returns the signed-in user", async () => {
      const cookie = getSessionCookie(await signUp().expect(201));

      const response = await getMe(cookie).expect(200);

      expect(response.body).toEqual({ username: "user_1" });
    });

    it("returns 401 without a cookie", async () => {
      await request(app.getHttpServer()).get("/api/user/me").expect(401);
    });
  });

  describe("POST /api/auth/sign-out", () => {
    it("ends the session", async () => {
      const cookie = getSessionCookie(await signUp().expect(201));

      await request(app.getHttpServer())
        .post("/api/auth/sign-out")
        .set("Cookie", cookie)
        .expect(204);

      await getMe(cookie).expect(401);
    });
  });
});

function getSetCookie(response: Response): string {
  const [setCookie] = response.get("Set-Cookie") ?? [];

  if (!setCookie) {
    throw new Error("The response has no Set-Cookie header");
  }

  return setCookie;
}

function getSessionCookie(response: Response): string {
  return getSetCookie(response).split(";")[0];
}
