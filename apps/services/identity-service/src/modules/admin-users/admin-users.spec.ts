import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../database/prisma.service.js";
import { AccountType } from "../../generated/prisma/enums.js";
import { SuperAdminGuard } from "../auth/guards/super-admin.guard.js";
import { AdminUsersService } from "./admin-users.service.js";

describe("AdminUsersModule (Super Admin Candidate Management)", () => {
  describe("SuperAdminGuard", () => {
    const guard = new SuperAdminGuard();
    const makeContext = (user?: { userId: string; accountType: string }) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ user }),
        }),
      }) as unknown as ExecutionContext;

    it("1. permits SUPER_ADMIN", () => {
      expect(
        guard.canActivate(
          makeContext({ userId: "admin-1", accountType: "SUPER_ADMIN" }),
        ),
      ).toBe(true);
    });

    it("2. rejects CANDIDATE with ForbiddenException", () => {
      expect(() =>
        guard.canActivate(
          makeContext({ userId: "cand-1", accountType: "CANDIDATE" }),
        ),
      ).toThrow(ForbiddenException);
    });

    it("3. rejects COMPANY with ForbiddenException", () => {
      expect(() =>
        guard.canActivate(
          makeContext({ userId: "comp-1", accountType: "COMPANY" }),
        ),
      ).toThrow(ForbiddenException);
    });

    it("rejects unauthenticated request with UnauthorizedException", () => {
      expect(() => guard.canActivate(makeContext(undefined))).toThrow(
        UnauthorizedException,
      );
    });
  });

  describe("AdminUsersService", () => {
    let service: AdminUsersService;
    let prisma: {
      user: {
        findMany: ReturnType<typeof vi.fn>;
        count: ReturnType<typeof vi.fn>;
        findUnique: ReturnType<typeof vi.fn>;
        update: ReturnType<typeof vi.fn>;
      };
      authSession: {
        updateMany: ReturnType<typeof vi.fn>;
      };
      refreshToken: {
        updateMany: ReturnType<typeof vi.fn>;
      };
      $transaction: ReturnType<typeof vi.fn>;
    };
    let tx: {
      user: {
        update: ReturnType<typeof vi.fn>;
      };
      authSession: {
        updateMany: ReturnType<typeof vi.fn>;
      };
      refreshToken: {
        updateMany: ReturnType<typeof vi.fn>;
      };
    };

    const candidateId = "11111111-1111-4111-8111-111111111111";

    beforeEach(() => {
      tx = {
        user: { update: vi.fn() },
        authSession: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
        refreshToken: { updateMany: vi.fn().mockResolvedValue({ count: 3 }) },
      };

      prisma = {
        user: {
          findMany: vi.fn(),
          count: vi.fn(),
          findUnique: vi.fn(),
          update: vi.fn(),
        },
        authSession: { updateMany: vi.fn() },
        refreshToken: { updateMany: vi.fn() },
        $transaction: vi.fn(
          async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx),
        ),
      };

      service = new AdminUsersService(prisma as unknown as PrismaService);
    });

    it("4. listing returns only CANDIDATE accounts", async () => {
      const candidates = [
        {
          id: candidateId,
          firstName: "Ajay",
          lastName: "Kumar",
          email: "ajay@example.com",
          accountType: AccountType.CANDIDATE,
          isActive: true,
          isVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];
      prisma.user.findMany.mockResolvedValue(candidates);
      prisma.user.count.mockResolvedValue(1);

      const result = await service.listCandidates({});

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { accountType: AccountType.CANDIDATE },
        }),
      );
      expect(result.data).toEqual(candidates);
      expect(result.meta).toEqual({
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
    });

    it("5. search and status filtering work", async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.listCandidates({
        search: "ajay",
        status: "INACTIVE",
      });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            accountType: AccountType.CANDIDATE,
            isActive: false,
            OR: expect.any(Array),
          }),
        }),
      );
    });

    it("6. pagination works", async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(45);

      const result = await service.listCandidates({ page: 2, limit: 10 });

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
        }),
      );
      expect(result.meta).toEqual({
        total: 45,
        page: 2,
        limit: 10,
        totalPages: 5,
      });
    });

    it("7 & 8. deactivation sets isActive false and revokes all active sessions and refresh tokens", async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: candidateId,
        accountType: AccountType.CANDIDATE,
        isActive: true,
      });
      const updatedUser = {
        id: candidateId,
        accountType: AccountType.CANDIDATE,
        isActive: false,
      };
      tx.user.update.mockResolvedValue(updatedUser);

      const result = await service.deactivateCandidate(candidateId);

      expect(tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: candidateId },
          data: { isActive: false },
        }),
      );
      expect(tx.authSession.updateMany).toHaveBeenCalledWith({
        where: { userId: candidateId, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(tx.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { session: { userId: candidateId }, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
      expect(result.isActive).toBe(false);
    });

    it("9. deactivation rejects COMPANY and SUPER_ADMIN targets", async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: "comp-1",
        accountType: AccountType.COMPANY,
        isActive: true,
      });
      await expect(service.deactivateCandidate("comp-1")).rejects.toThrow(
        BadRequestException,
      );

      prisma.user.findUnique.mockResolvedValue({
        id: "admin-1",
        accountType: AccountType.SUPER_ADMIN,
        isActive: true,
      });
      await expect(service.deactivateCandidate("admin-1")).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it("10 & 11. activation sets isActive true and does not restore revoked sessions", async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: candidateId,
        accountType: AccountType.CANDIDATE,
        isActive: false,
      });
      prisma.user.update.mockResolvedValue({
        id: candidateId,
        accountType: AccountType.CANDIDATE,
        isActive: true,
      });

      const result = await service.activateCandidate(candidateId);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: candidateId },
          data: { isActive: true },
        }),
      );
      expect(prisma.authSession.updateMany).not.toHaveBeenCalled();
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
      expect(result.isActive).toBe(true);
    });

    it("12. missing user returns NotFoundException (404)", async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.deactivateCandidate("missing-id")).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.activateCandidate("missing-id")).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
