import { Controller, Get, UnauthorizedException } from "@nestjs/common";
import { CurrentUserId } from "../auth/current-user-id.decorator.js";
import { UsersService } from "./users.service.js";

@Controller("user")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get("me")
  async getMe(@CurrentUserId() userId: number) {
    const user = await this.users.findById(userId);

    if (!user) {
      throw new UnauthorizedException("You are not signed in");
    }

    return { username: user.username };
  }
}
