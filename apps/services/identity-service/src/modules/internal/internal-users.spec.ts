import {
  BadRequestException,
  UnauthorizedException,
  ValidationPipe,
  type ExecutionContext,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../database/prisma.service.js";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { BatchUsersDto } from "./dto/batch-users.dto.js";
import { InternalUsersService } from "./internal-users.service.js";

describe("Identity Service Internal API", () => {
  describe("InternalServiceGuard", () => {
    const makeContext = (secretHeader?: string): ExecutionContext =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({
            headers:
              secretHeader !== undefined
                ? { "x-internal-service-secret": secretHeader }
                : {},
          }),
        }),
      }) as unknown as ExecutionContext;

    it("rejects when INTERNAL_SERVICE_SECRET is missing from configuration", () => {
      const config = { get: vi.fn().mockReturnValue("") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(() => guard.canActivate(makeContext("some-secret"))).toThrow(
        UnauthorizedException,
      );
    });

    it("rejects when x-internal-service-secret header is missing", () => {
      const config = { get: vi.fn().mockReturnValue("identity-secret-123") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(() => guard.canActivate(makeContext(undefined))).toThrow(
        UnauthorizedException,
      );
    });

    it("rejects when secret is invalid or has mismatched length", () => {
      const config = { get: vi.fn().mockReturnValue("identity-secret-123") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(() => guard.canActivate(makeContext("wrong-secret"))).toThrow(
        UnauthorizedException,
      );
      expect(() =>
        guard.canActivate(makeContext("identity-secret-999")),
      ).toThrow(UnauthorizedException);
    });

    it("allows request when secret matches", () => {
      const config = { get: vi.fn().mockReturnValue("identity-secret-123") };
      const guard = new InternalServiceGuard(config as unknown as ConfigService);
      expect(guard.canActivate(makeContext("identity-secret-123"))).toBe(true);
    });
  });

  describe("BatchUsersDto", () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it("rejects empty arrays", async () => {
      await expect(
        pipe.transform(
          { userIds: [] },
          { type: "body", metatype: BatchUsersDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("rejects invalid payloads", async () => {
      await expect(
        pipe.transform(
          { userIds: ["invalid-uuid"] },
          { type: "body", metatype: BatchUsersDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("rejects batches exceeding 100 IDs", async () => {
      const ids = Array.from(
        { length: 101 },
        (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      );
      await expect(
        pipe.transform(
          { userIds: ids },
          { type: "body", metatype: BatchUsersDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe("InternalUsersService", () => {
    let service: InternalUsersService;
    let prisma: {
      user: { findMany: ReturnType<typeof vi.fn> };
    };

    beforeEach(() => {
      prisma = {
        user: { findMany: vi.fn() },
      };
      service = new InternalUsersService(prisma as unknown as PrismaService);
    });

    it("retrieves only id, firstName, lastName, and email", async () => {
      const id1 = "11111111-1111-4111-8111-111111111111";
      const users = [
        {
          id: id1,
          firstName: "Ajay",
          lastName: "Kumar",
          email: "ajay@example.com",
        },
      ];
      prisma.user.findMany.mockResolvedValue(users);

      const result = await service.getUsersBatch([id1, id1]);

      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { id: { in: [id1] } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
        },
      });
      expect(result).toEqual({ users });
    });

    it("handles unknown IDs gracefully", async () => {
      prisma.user.findMany.mockResolvedValue([]);

      const result = await service.getUsersBatch([
        "99999999-9999-4999-8999-999999999999",
      ]);

      expect(result).toEqual({ users: [] });
    });
  });
});
