import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module.js";
import { PasswordService } from "./password.service.js";
import { UsersService } from "./users.service.js";

@Module({
  imports: [PrismaModule],
  providers: [UsersService, PasswordService],
  exports: [UsersService],
})
export class UsersModule {}
