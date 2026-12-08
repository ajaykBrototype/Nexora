import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PreferencesController } from "./preferences.controller.js";
import { PreferencesService } from "./preferences.service.js";
import { UpsertPreferencesDto } from "./dto/upsert-preferences.dto.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { WorkMode } from "../generated/prisma/enums.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("PreferencesModule", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };
  const profileId = "22222222-2222-4222-8222-222222222222";

  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    candidatePreference: {
      findUnique: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };
  let service: PreferencesService;
  let controller: PreferencesController;

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      candidatePreference: {
        findUnique: vi.fn(),
        upsert: vi.fn(),
        update: vi.fn(),
      },
    };
    service = new PreferencesService(prisma as unknown as PrismaService);
    controller = new PreferencesController(service);
  });

  it("applies JwtAuthGuard and CandidateRoleGuard on PreferencesController", () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, PreferencesController);
    expect(guards).toEqual([JwtAuthGuard, CandidateRoleGuard]);
  });

  it("creates or replaces preferences via PUT", async () => {
    const saved = {
      id: "pref-1",
      profileId,
      desiredJobTitle: "Backend Engineer",
      preferredLocation: "Remote",
      workMode: WorkMode.REMOTE,
      expectedSalaryMin: 80000,
      expectedSalaryMax: 120000,
      noticePeriodDays: 30,
      availableToWork: true,
    };
    prisma.candidatePreference.upsert.mockResolvedValue(saved);

    const result = await controller.upsertPreferences(candidateUser, {
      desiredJobTitle: " Backend Engineer ",
      preferredLocation: " Remote ",
      workMode: WorkMode.REMOTE,
      expectedSalaryMin: 80000,
      expectedSalaryMax: 120000,
      noticePeriodDays: 30,
      availableToWork: true,
    });

    expect(result).toEqual(saved);
    expect(prisma.candidatePreference.upsert).toHaveBeenCalledWith({
      where: { profileId },
      create: expect.objectContaining({
        profileId,
        desiredJobTitle: "Backend Engineer",
        preferredLocation: "Remote",
        workMode: WorkMode.REMOTE,
      }),
      update: expect.objectContaining({
        desiredJobTitle: "Backend Engineer",
        preferredLocation: "Remote",
        workMode: WorkMode.REMOTE,
      }),
    });
  });

  it("retrieves preferences for the authenticated candidate", async () => {
    const prefs = { id: "pref-1", profileId, workMode: WorkMode.HYBRID };
    prisma.candidatePreference.findUnique.mockResolvedValue(prefs);

    const result = await controller.getPreferences(candidateUser);

    expect(result).toEqual(prefs);
    expect(prisma.candidatePreference.findUnique).toHaveBeenCalledWith({
      where: { profileId },
    });
  });

  it("throws NotFoundException when preference record is missing", async () => {
    prisma.candidatePreference.findUnique.mockResolvedValue(null);

    await expect(controller.getPreferences(candidateUser)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      controller.updatePreferences(candidateUser, { noticePeriodDays: 15 }),
    ).rejects.toThrow(NotFoundException);
  });

  it("partially updates only supplied fields via PATCH", async () => {
    const existing = {
      id: "pref-1",
      profileId,
      desiredJobTitle: "Backend Engineer",
      expectedSalaryMin: 80000,
      expectedSalaryMax: 120000,
      noticePeriodDays: 30,
    };
    const updated = { ...existing, noticePeriodDays: 15 };
    prisma.candidatePreference.findUnique.mockResolvedValue(existing);
    prisma.candidatePreference.update.mockResolvedValue(updated);

    const result = await controller.updatePreferences(candidateUser, {
      noticePeriodDays: 15,
    });

    expect(result).toEqual(updated);
    expect(prisma.candidatePreference.update).toHaveBeenCalledWith({
      where: { profileId },
      data: { noticePeriodDays: 15 },
    });
  });

  it("rejects salary minimum greater than maximum on PUT and PATCH", async () => {
    await expect(
      controller.upsertPreferences(candidateUser, {
        expectedSalaryMin: 150000,
        expectedSalaryMax: 100000,
      }),
    ).rejects.toThrow(BadRequestException);

    prisma.candidatePreference.findUnique.mockResolvedValue({
      id: "pref-1",
      profileId,
      expectedSalaryMin: 80000,
      expectedSalaryMax: 120000,
    });

    await expect(
      controller.updatePreferences(candidateUser, {
        expectedSalaryMin: 150000,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("validates negative notice period and invalid workMode via ValidationPipe", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { noticePeriodDays: -1 },
        { type: "body", metatype: UpsertPreferencesDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { workMode: "INVALID_MODE" },
        { type: "body", metatype: UpsertPreferencesDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("throws NotFoundException when candidate profile is missing", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(controller.getPreferences(candidateUser)).rejects.toThrow(
      NotFoundException,
    );
  });
});
