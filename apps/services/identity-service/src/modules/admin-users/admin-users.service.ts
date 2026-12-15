import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service.js";
import { AccountType } from "../../generated/prisma/enums.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { ListAdminUsersDto } from "./dto/list-admin-users.dto.js";

const CANDIDATE_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  accountType: true,
  isActive: true,
  isVerified: true,
  createdAt: true,
  updatedAt: true,
} as const;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listCandidates(query: ListAdminUsersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.UserWhereInput = {
      accountType: AccountType.CANDIDATE,
    };

    if (query.status === "ACTIVE") {
      where.isActive = true;
    } else if (query.status === "INACTIVE") {
      where.isActive = false;
    }

    if (search) {
      const orConditions: Prisma.UserWhereInput[] = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
      if (UUID_REGEX.test(search)) {
        orConditions.push({ id: search });
      }
      where.OR = orConditions;
    }

    const [data, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: CANDIDATE_SELECT,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async deactivateCandidate(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, accountType: true, isActive: true },
    });

    if (!user) {
      throw new NotFoundException("Candidate user not found");
    }

    if (user.accountType !== AccountType.CANDIDATE) {
      throw new BadRequestException(
        "Only CANDIDATE accounts can be managed through this endpoint",
      );
    }

    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { isActive: false },
        select: CANDIDATE_SELECT,
      });

      await tx.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.refreshToken.updateMany({
        where: { session: { userId }, revokedAt: null },
        data: { revokedAt: now },
      });

      return updatedUser;
    });
  }

  async activateCandidate(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, accountType: true, isActive: true },
    });

    if (!user) {
      throw new NotFoundException("Candidate user not found");
    }

    if (user.accountType !== AccountType.CANDIDATE) {
      throw new BadRequestException(
        "Only CANDIDATE accounts can be managed through this endpoint",
      );
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive: true },
      select: CANDIDATE_SELECT,
    });
  }
}
