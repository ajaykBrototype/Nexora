import { UnauthorizedException } from "@nestjs/common";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../../database/prisma.service.js";
import { SessionService } from "./session.service.js";

describe("SessionService — rotateRefreshToken", () => {
  let service: SessionService;
  let prisma: {
    refreshToken: {
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    authSession: {
      updateMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      refreshToken: {
        findUnique: vi.fn(),
        updateMany: vi.fn(),
      },
      authSession: {
        updateMany: vi.fn(),
      },
      $transaction: vi.fn().mockResolvedValue([]),
    };
    service = new SessionService(prisma as unknown as PrismaService);
  });

  it("returns ACCOUNT_DEACTIVATED when user is inactive even if token and session were revoked", async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: "rt-1",
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      session: {
        id: "sess-1",
        revokedAt: new Date(),
        user: {
          id: "user-1",
          isActive: false,
          isVerified: true,
        },
      },
    });

    await expect(service.rotateRefreshToken("raw-token")).rejects.toThrow(
      UnauthorizedException,
    );

    try {
      await service.rotateRefreshToken("raw-token");
    } catch (err) {
      expect(err).toBeInstanceOf(UnauthorizedException);
      expect((err as UnauthorizedException).getResponse()).toEqual({
        statusCode: 401,
        code: "ACCOUNT_DEACTIVATED",
        message:
          "Your account has been deactivated by the platform administrator. Please contact support for assistance.",
      });
    }
  });

  it("preserves reuse detection for active users with a revoked refresh token", async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: "rt-1",
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      session: {
        id: "sess-1",
        revokedAt: null,
        user: {
          id: "user-1",
          isActive: true,
          isVerified: true,
        },
      },
    });

    await expect(service.rotateRefreshToken("raw-token")).rejects.toThrow(
      "Refresh token reuse detected. Please log in again.",
    );
  });

  it("preserves invalid refresh token error when token does not exist", async () => {
    prisma.refreshToken.findUnique.mockResolvedValue(null);

    await expect(service.rotateRefreshToken("missing-token")).rejects.toThrow(
      "Invalid refresh token",
    );
  });
});
