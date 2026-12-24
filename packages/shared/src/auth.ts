import { z } from "zod";

const usernameSchema = z
  .string()
  .min(3)
  .max(32)
  .regex(/^[a-z0-9_]+$/, "Only a-z, 0-9 and _ are allowed");

const passwordSchema = z.string().min(8).max(64);

export const credentialsSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
});

export type Credentials = z.infer<typeof credentialsSchema>;
