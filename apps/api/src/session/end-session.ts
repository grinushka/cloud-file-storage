import { promisify } from "node:util";
import type { Request, Response } from "express";
import { SESSION_COOKIE_NAME, SESSION_COOKIE_PATH } from "./setup-session.js";

export async function endSession(request: Request, response: Response) {
  const destroy = promisify((done: (error?: unknown) => void) => request.session.destroy(done));
  await destroy();

  response.clearCookie(SESSION_COOKIE_NAME, { path: SESSION_COOKIE_PATH });
}
