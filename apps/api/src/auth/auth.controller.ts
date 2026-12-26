import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { credentialsSchema, type Credentials } from "@app/shared";
import type { Request } from "express";
import { startSession } from "../session/start-session.js";
import { UsersService } from "../users/users.service.js";

@Controller("auth")
export class AuthController {
  constructor(private readonly users: UsersService) {}

  @Post("sign-up")
  async signUp(
    @Body({ schema: credentialsSchema }) credentials: Credentials,
    @Req() request: Request,
  ) {
    const user = await this.users.create(credentials);
    await startSession(request, user.id);

    return { username: user.username };
  }

  @Post("sign-in")
  @HttpCode(HttpStatus.OK)
  async signIn(
    @Body({ schema: credentialsSchema }) credentials: Credentials,
    @Req() request: Request,
  ) {
    const user = await this.users.findByCredentials(credentials);

    if (!user) {
      throw new UnauthorizedException("Wrong username or password");
    }

    await startSession(request, user.id);

    return { username: user.username };
  }
}
