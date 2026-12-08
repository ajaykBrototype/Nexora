import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from "@nestjs/common";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { ExperienceController } from "./experience.controller.js";
import { ExperienceService } from "./experience.service.js";
import { CreateExperienceDto } from "./dto/create-experience.dto.js";
import { EmploymentType } from "../generated/prisma/enums.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("ExperienceModule", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };

  const profileId = "22222222-2222-4222-8222-222222222222";
  const experienceId = "33333333-3333-4333-8333-333333333333";

  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    experience: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let service: ExperienceService;
  let controller: ExperienceController;

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      experience: {
        create: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new ExperienceService(prisma as unknown as PrismaService);
    controller = new ExperienceController(service);
  });

  it("creates an experience record successfully", async () => {
    const created = {
      id: experienceId,
      profileId,
      company: "Acme Corp",
      jobTitle: "Senior Engineer",
      employmentType: EmploymentType.FULL_TIME,
      location: "Remote",
      startDate: new Date("2022-01-01"),
      endDate: new Date("2024-01-01"),
      isCurrent: false,
      description: "Built backend services",
    };
    prisma.experience.create.mockResolvedValue(created);

    const result = await controller.create(candidateUser, {
      company: " Acme Corp ",
      position: " Senior Engineer ",
      employmentType: EmploymentType.FULL_TIME,
      location: " Remote ",
      startDate: "2022-01-01",
      endDate: "2024-01-01",
      currentlyWorking: false,
      description: " Built backend services ",
    });

    expect(result).toEqual(created);
    expect(prisma.experience.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        profileId,
        company: "Acme Corp",
        jobTitle: "Senior Engineer",
        location: "Remote",
        description: "Built backend services",
        isCurrent: false,
      }),
    });
  });

  it("validates required fields via ValidationPipe", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { company: "   ", position: "", startDate: "2022-01-01" },
        { type: "body", metatype: CreateExperienceDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("lists experiences for the authenticated candidate", async () => {
    const records = [{ id: experienceId, company: "Acme Corp" }];
    prisma.experience.findMany.mockResolvedValue(records);

    const result = await controller.findAll(candidateUser);

    expect(result).toEqual(records);
    expect(prisma.experience.findMany).toHaveBeenCalledWith({
      where: { profileId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });
  });

  it("gets one experience record", async () => {
    const record = { id: experienceId, profileId, company: "Acme Corp" };
    prisma.experience.findFirst.mockResolvedValue(record);

    const result = await controller.findOne(candidateUser, experienceId);

    expect(result).toEqual(record);
  });

  it("throws NotFoundException when experience is not found", async () => {
    prisma.experience.findFirst.mockResolvedValue(null);

    await expect(
      controller.findOne(candidateUser, experienceId),
    ).rejects.toThrow(NotFoundException);
  });

  it("updates an experience record", async () => {
    const existing = {
      id: experienceId,
      profileId,
      company: "Acme Corp",
      jobTitle: "Engineer",
      startDate: new Date("2022-01-01"),
      endDate: new Date("2024-01-01"),
      isCurrent: false,
    };
    const updated = { ...existing, jobTitle: "Staff Engineer" };
    prisma.experience.findFirst.mockResolvedValue(existing);
    prisma.experience.update.mockResolvedValue(updated);

    const result = await controller.update(candidateUser, experienceId, {
      position: " Staff Engineer ",
    });

    expect(result).toEqual(updated);
    expect(prisma.experience.update).toHaveBeenCalledWith({
      where: { id: experienceId },
      data: { jobTitle: "Staff Engineer" },
    });
  });

  it("prevents access, update, or deletion of another candidate's record", async () => {
    prisma.experience.findFirst.mockResolvedValue(null);

    await expect(
      controller.findOne(candidateUser, experienceId),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.update(candidateUser, experienceId, { position: "Lead" }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.remove(candidateUser, experienceId),
    ).rejects.toThrow(NotFoundException);
  });

  it("deletes an experience record and returns a success message", async () => {
    prisma.experience.findFirst.mockResolvedValue({ id: experienceId, profileId });
    prisma.experience.delete.mockResolvedValue({ id: experienceId });

    const result = await controller.remove(candidateUser, experienceId);

    expect(result).toEqual({ message: "Experience record deleted successfully" });
    expect(prisma.experience.delete).toHaveBeenCalledWith({
      where: { id: experienceId },
    });
  });

  it("throws BadRequestException for invalid date range", async () => {
    await expect(
      controller.create(candidateUser, {
        company: "Acme Corp",
        position: "Engineer",
        startDate: "2025-01-01",
        endDate: "2024-01-01",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("clears endDate when currentlyWorking is true", async () => {
    prisma.experience.create.mockResolvedValue({
      id: experienceId,
      endDate: null,
      isCurrent: true,
    });

    await controller.create(candidateUser, {
      company: "Acme Corp",
      position: "Engineer",
      startDate: "2024-01-01",
      endDate: "2026-01-01",
      currentlyWorking: true,
    });

    expect(prisma.experience.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        endDate: null,
        isCurrent: true,
      }),
    });
  });

  it("creates current employment without an endDate", async () => {
    prisma.experience.create.mockResolvedValue({
      id: experienceId,
      endDate: null,
      isCurrent: true,
    });

    await controller.create(candidateUser, {
      company: "Acme Corp",
      position: "Engineer",
      startDate: "2024-01-01",
      currentlyWorking: true,
    });

    expect(prisma.experience.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        endDate: null,
        isCurrent: true,
      }),
    });
  });

  it("rejects previous employment without an endDate on create", async () => {
    await expect(
      controller.create(candidateUser, {
        company: "Acme Corp",
        position: "Engineer",
        startDate: "2024-01-01",
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      controller.create(candidateUser, {
        company: "Acme Corp",
        position: "Engineer",
        startDate: "2024-01-01",
        currentlyWorking: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("updates current employment to previous employment with a valid endDate", async () => {
    const existing = {
      id: experienceId,
      profileId,
      company: "Acme Corp",
      jobTitle: "Engineer",
      startDate: new Date("2024-01-01"),
      endDate: null,
      isCurrent: true,
    };
    const updated = {
      ...existing,
      isCurrent: false,
      endDate: new Date("2025-06-01"),
    };
    prisma.experience.findFirst.mockResolvedValue(existing);
    prisma.experience.update.mockResolvedValue(updated);

    const result = await controller.update(candidateUser, experienceId, {
      currentlyWorking: false,
      endDate: "2025-06-01",
    });

    expect(result).toEqual(updated);
    expect(prisma.experience.update).toHaveBeenCalledWith({
      where: { id: experienceId },
      data: {
        isCurrent: false,
        endDate: new Date("2025-06-01"),
      },
    });
  });

  it("rejects transitioning from current to previous employment without an endDate", async () => {
    prisma.experience.findFirst.mockResolvedValue({
      id: experienceId,
      profileId,
      company: "Acme Corp",
      jobTitle: "Engineer",
      startDate: new Date("2024-01-01"),
      endDate: null,
      isCurrent: true,
    });

    await expect(
      controller.update(candidateUser, experienceId, {
        currentlyWorking: false,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("preserves existing endDate when updating a previous employment record", async () => {
    const existingEndDate = new Date("2024-01-01");
    const existing = {
      id: experienceId,
      profileId,
      company: "Acme Corp",
      jobTitle: "Engineer",
      startDate: new Date("2022-01-01"),
      endDate: existingEndDate,
      isCurrent: false,
    };
    prisma.experience.findFirst.mockResolvedValue(existing);
    prisma.experience.update.mockResolvedValue({
      ...existing,
      location: "Hybrid",
    });

    await controller.update(candidateUser, experienceId, {
      location: "Hybrid",
    });

    expect(prisma.experience.update).toHaveBeenCalledWith({
      where: { id: experienceId },
      data: { location: "Hybrid" },
    });
  });

  it("clears location and description with null and trims strings on update", async () => {
    const existing = {
      id: experienceId,
      profileId,
      company: "Acme Corp",
      jobTitle: "Engineer",
      startDate: new Date("2022-01-01"),
      endDate: new Date("2024-01-01"),
      isCurrent: false,
    };
    prisma.experience.findFirst.mockResolvedValue(existing);
    prisma.experience.update.mockResolvedValue(existing);

    await controller.update(candidateUser, experienceId, {
      location: null as unknown as string,
      description: " Led backend ",
    });

    expect(prisma.experience.update).toHaveBeenCalledWith({
      where: { id: experienceId },
      data: {
        location: null,
        description: "Led backend",
      },
    });
  });
});
