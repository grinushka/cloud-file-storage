import { promisify } from "node:util";
import type { Request } from "express";

type Callback = (error?: unknown) => void;

export async function startSession(request: Request, userId: number) {
  const regenerate = promisify((done: Callback) => request.session.regenerate(done));
  await regenerate();

  request.session.userId = userId;

  const save = promisify((done: Callback) => request.session.save(done));
  await save();
}
