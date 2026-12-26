import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from "@nestjs/common";
import { credentialsSchema, type Credentials } from "@app/shared";
import type { Request, Response } from "express";
import { endSession } from "../session/end-session.js";
import { startSession } from "../session/start-session.js";
import { UsersService } from "../users/users.service.js";
import { Public } from "./public.decorator.js";

@Controller("auth")
export class AuthController {
  constructor(private readonly users: UsersService) {}

  @Public()
  @Post("sign-up")
  async signUp(
    @Body({ schema: credentialsSchema }) credentials: Credentials,
    @Req() request: Request,
  ) {
    const user = await this.users.create(credentials);
    await startSession(request, user.id);

    return { username: user.username };
  }

  @Public()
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

  @Post("sign-out")
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await endSession(request, response);
  }
}
