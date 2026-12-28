import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module.js";
import { PasswordService } from "./password.service.js";
import { PrismaUserRepository } from "./prisma-user.repository.js";
import { UserRepository } from "./user.repository.js";
import { UsersController } from "./users.controller.js";
import { UsersService } from "./users.service.js";

@Module({
  imports: [PrismaModule],
  controllers: [UsersController],
  providers: [
    UsersService,
    PasswordService,
    { provide: UserRepository, useClass: PrismaUserRepository },
  ],
  exports: [UsersService],
})
export class UsersModule {}
