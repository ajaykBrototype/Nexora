import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { CandidateRoleGuard } from "./auth/guards/candidate-role.guard.js";
import { CompanyUserGuard } from "./auth/guards/company-user.guard.js";
import type { PrismaService } from "./database/prisma.service.js";

describe("Application Service Foundation", () => {
  it("returns health status when database is connected", async () => {
    const mockPrisma = {
      $queryRaw: vi.fn().mockResolvedValue([{ "?column?": 1 }]),
    } as unknown as PrismaService;
    const controller = new AppController(new AppService(mockPrisma));

    const result = await controller.getHealth();

    expect(result.service).toBe("application-service");
    expect(result.status).toBe("ok");
    expect(result.database).toBe("connected");
    expect(typeof result.timestamp).toBe("string");
  });

  it("enforces CandidateRoleGuard", () => {
    const guard = new CandidateRoleGuard();
    const makeCtx = (user: unknown) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(makeCtx(undefined))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      guard.canActivate(makeCtx({ userId: "1", accountType: "COMPANY" })),
    ).toThrow(ForbiddenException);
    expect(
      guard.canActivate(makeCtx({ userId: "1", accountType: "CANDIDATE" })),
    ).toBe(true);
  });

  it("enforces CompanyUserGuard", () => {
    const guard = new CompanyUserGuard();
    const makeCtx = (user: unknown) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ user }) }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(makeCtx(undefined))).toThrow(
      UnauthorizedException,
    );
    expect(() =>
      guard.canActivate(makeCtx({ userId: "1", accountType: "CANDIDATE" })),
    ).toThrow(ForbiddenException);
    expect(
      guard.canActivate(makeCtx({ userId: "1", accountType: "COMPANY" })),
    ).toBe(true);
  });
});
