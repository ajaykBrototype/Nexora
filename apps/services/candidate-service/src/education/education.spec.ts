import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ParseUUIDPipe,
  ValidationPipe,
} from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { EducationController } from "./education.controller.js";
import { EducationService } from "./education.service.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { CreateEducationDto } from "./dto/create-education.dto.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("EducationModule", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };

  const profileId = "22222222-2222-4222-8222-222222222222";
  const educationId = "33333333-3333-4333-8333-333333333333";

  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    education: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let service: EducationService;
  let controller: EducationController;

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      education: {
        create: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new EducationService(prisma as unknown as PrismaService);
    controller = new EducationController(service);
  });

  it("creates an education record for the authenticated candidate", async () => {
    const created = {
      id: educationId,
      profileId,
      institution: "MIT",
      degree: "B.Tech",
      fieldOfStudy: "Computer Science",
      startDate: new Date("2020-08-01"),
      endDate: new Date("2024-05-01"),
      grade: "9.2",
      description: "Graduated with honors",
    };
    prisma.education.create.mockResolvedValue(created);

    const result = await controller.create(candidateUser, {
      institution: " MIT ",
      degree: " B.Tech ",
      fieldOfStudy: "Computer Science",
      startDate: "2020-08-01",
      endDate: "2024-05-01",
      grade: "9.2",
      description: "Graduated with honors",
    });

    expect(result).toEqual(created);
    expect(prisma.education.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        profileId,
        institution: "MIT",
        degree: "B.Tech",
      }),
    });
  });

  it("clears endDate when currentlyStudying is true", async () => {
    prisma.education.create.mockResolvedValue({ id: educationId, endDate: null });

    await controller.create(candidateUser, {
      institution: "Stanford",
      degree: "M.S.",
      startDate: "2024-09-01",
      endDate: "2026-06-01",
      currentlyStudying: true,
    });

    expect(prisma.education.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        endDate: null,
      }),
    });
  });

  it("retrieves all education records for the candidate", async () => {
    const records = [{ id: educationId, institution: "MIT" }];
    prisma.education.findMany.mockResolvedValue(records);

    const result = await controller.findAll(candidateUser);

    expect(result).toEqual(records);
    expect(prisma.education.findMany).toHaveBeenCalledWith({
      where: { profileId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });
  });

  it("retrieves a single education record", async () => {
    const record = { id: educationId, profileId, institution: "MIT" };
    prisma.education.findFirst.mockResolvedValue(record);

    const result = await controller.findOne(candidateUser, educationId);

    expect(result).toEqual(record);
  });

  it("updates an education record", async () => {
    const existing = {
      id: educationId,
      profileId,
      institution: "MIT",
      degree: "B.Tech",
      startDate: new Date("2020-08-01"),
      endDate: new Date("2024-05-01"),
    };
    const updated = { ...existing, grade: "9.5" };
    prisma.education.findFirst.mockResolvedValue(existing);
    prisma.education.update.mockResolvedValue(updated);

    const result = await controller.update(candidateUser, educationId, {
      grade: "9.5",
    });

    expect(result).toEqual(updated);
    expect(prisma.education.update).toHaveBeenCalledWith({
      where: { id: educationId },
      data: { grade: "9.5" },
    });
  });

  it("deletes an education record", async () => {
    prisma.education.findFirst.mockResolvedValue({ id: educationId, profileId });
    prisma.education.delete.mockResolvedValue({ id: educationId });

    const result = await controller.remove(candidateUser, educationId);

    expect(result).toEqual({ message: "Education record deleted successfully" });
    expect(prisma.education.delete).toHaveBeenCalledWith({
      where: { id: educationId },
    });
  });

  it("throws NotFoundException when candidate profile is missing", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(controller.findAll(candidateUser)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("returns 404 when accessing, updating, or deleting another candidate's record", async () => {
    prisma.education.findFirst.mockResolvedValue(null);

    await expect(
      controller.findOne(candidateUser, educationId),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.update(candidateUser, educationId, { degree: "M.Tech" }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.remove(candidateUser, educationId),
    ).rejects.toThrow(NotFoundException);
  });

  it("throws BadRequestException when startDate is after endDate", async () => {
    await expect(
      controller.create(candidateUser, {
        institution: "MIT",
        degree: "B.Tech",
        startDate: "2025-01-01",
        endDate: "2024-01-01",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects non-UUID educationId via ParseUUIDPipe", async () => {
    const pipe = new ParseUUIDPipe();
    await expect(
      pipe.transform("not-a-uuid", { type: "param", data: "educationId" }),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects missing or whitespace-only required fields via ValidationPipe", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { institution: "   ", degree: "" },
        { type: "body", metatype: CreateEducationDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("rejects non-candidate account or missing user in CandidateRoleGuard", () => {
    const guard = new CandidateRoleGuard();

    const makeContext = (user: unknown) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ user }),
        }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(makeContext(undefined))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      guard.canActivate(makeContext({ userId: "1", accountType: "COMPANY" })),
    ).toThrow(ForbiddenException);
    expect(guard.canActivate(makeContext(candidateUser))).toBe(true);
  });

  it("clears fieldOfStudy, grade, and description with null and trims strings on update", async () => {
    const existing = {
      id: educationId,
      profileId,
      institution: "MIT",
      degree: "B.Tech",
      startDate: new Date("2020-08-01"),
      endDate: new Date("2024-05-01"),
    };
    prisma.education.findFirst.mockResolvedValue(existing);
    prisma.education.update.mockResolvedValue(existing);

    await controller.update(candidateUser, educationId, {
      fieldOfStudy: null as unknown as string,
      grade: " 9.8 ",
      description: null as unknown as string,
    });

    expect(prisma.education.update).toHaveBeenCalledWith({
      where: { id: educationId },
      data: {
        fieldOfStudy: null,
        grade: "9.8",
        description: null,
      },
    });
  });
});
