import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";

@Injectable()
export class InternalUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getUsersBatch(userIds: string[]) {
    const uniqueIds = Array.from(new Set(userIds));

    const users = await this.prisma.user.findMany({
      where: {
        id: {
          in: uniqueIds,
        },
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
      },
    });

    return { users };
  }
}
