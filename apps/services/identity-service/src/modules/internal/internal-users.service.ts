import { ConflictException, Injectable } from "@nestjs/common";
import * as argon2 from "argon2";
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

  async createRecruiterUser(params: {
    email: string;
    name: string;
    password: string;
  }) {
    const normalizedEmail = params.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException(
        "An account with this email already exists. Please sign in instead.",
      );
    }

    const parts = params.name.trim().split(/\s+/);
    const firstName = parts[0] || "Recruiter";
    const lastName = parts.slice(1).join(" ") || "";
    const passwordHash = await argon2.hash(params.password);

    const user = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        firstName,
        lastName,
        passwordHash,
        accountType: "COMPANY",
        isVerified: true,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
      },
    });

    return user;
  }
}
