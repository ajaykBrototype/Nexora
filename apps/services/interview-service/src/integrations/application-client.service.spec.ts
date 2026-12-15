import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ApplicationClientService,
  type InternalApplicationResponse,
} from "./application-client.service.js";

describe("ApplicationClientService", () => {
  let service: ApplicationClientService;
  let config: { get: ReturnType<typeof vi.fn> };

  const baseApp: InternalApplicationResponse = {
    id: "app-1",
    organizationId: "org-1",
    jobId: "job-1",
    identityUserId: "cand-1",
    status: "SHORTLISTED",
    currentStageId: "stage-1",
    assignedRecruiterId: "rec-1",
  };

  beforeEach(() => {
    config = {
      get: vi.fn((key: string) => {
        if (key === "APPLICATION_SERVICE_URL") return "http://localhost:3005";
        if (key === "INTERNAL_SERVICE_SECRET") return "secret-123";
        return undefined;
      }),
    };
    service = new ApplicationClientService(config as unknown as ConfigService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("retrieves internal application with x-internal-service-secret", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(baseApp), { status: 200 }),
    );

    const res = await service.getInternalApplication("app-1", "org-1");
    expect(res).toEqual(baseApp);
    expect(fetchSpy).toHaveBeenCalledWith(
      "http://localhost:3005/api/v1/applications/internal/app-1?organizationId=org-1",
      expect.objectContaining({
        headers: expect.objectContaining({
          "x-internal-service-secret": "secret-123",
        }),
      }),
    );
  });

  it("maps 404, 401, 5xx, and network errors appropriately", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 404 }))
      .mockResolvedValueOnce(new Response("", { status: 401 }))
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockRejectedValueOnce(new Error("ECONNREFUSED"));

    await expect(
      service.getInternalApplication("app-1", "org-1"),
    ).rejects.toThrow(NotFoundException);
    await expect(
      service.getInternalApplication("app-1", "org-1"),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.getInternalApplication("app-1", "org-1"),
    ).rejects.toThrow(ServiceUnavailableException);
    await expect(
      service.getInternalApplication("app-1", "org-1"),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it("validateForScheduling allows OWNER/ADMIN and assigned RECRUITER, rejects others", () => {
    expect(() =>
      service.validateForScheduling(
        baseApp,
        { userId: "owner-1", accountType: "COMPANY" },
        "OWNER",
      ),
    ).not.toThrow();

    expect(() =>
      service.validateForScheduling(
        baseApp,
        { userId: "rec-1", accountType: "COMPANY" },
        "RECRUITER",
      ),
    ).not.toThrow();

    expect(() =>
      service.validateForScheduling(
        baseApp,
        { userId: "rec-2", accountType: "COMPANY" },
        "RECRUITER",
      ),
    ).toThrow(ForbiddenException);

    expect(() =>
      service.validateForScheduling(
        baseApp,
        { userId: "cand-1", accountType: "CANDIDATE" },
        undefined,
      ),
    ).toThrow(ForbiddenException);

    for (const status of ["DRAFT", "REJECTED", "WITHDRAWN"]) {
      expect(() =>
        service.validateForScheduling(
          { ...baseApp, status },
          { userId: "owner-1", accountType: "COMPANY" },
          "OWNER",
        ),
      ).toThrow(BadRequestException);
    }
  });
});
