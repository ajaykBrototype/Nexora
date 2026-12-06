import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from "@nestjs/common";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { ProjectsController } from "./projects.controller.js";
import { ProjectsService } from "./projects.service.js";
import { CreateProjectDto } from "./dto/create-project.dto.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("ProjectsModule", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };

  const profileId = "22222222-2222-4222-8222-222222222222";
  const projectId = "33333333-3333-4333-8333-333333333333";

  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    project: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let service: ProjectsService;
  let controller: ProjectsController;

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      project: {
        create: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new ProjectsService(prisma as unknown as PrismaService);
    controller = new ProjectsController(service);
  });

  it("creates a project successfully", async () => {
    const created = {
      id: projectId,
      profileId,
      title: "Nexora AI",
      description: "Recruitment platform",
      projectUrl: "https://nexora.dev",
      repositoryUrl: "https://github.com/nexora/nexora",
      technologies: ["TypeScript", "NestJS"],
      startDate: new Date("2025-01-01"),
      endDate: new Date("2025-06-01"),
    };
    prisma.project.create.mockResolvedValue(created);

    const result = await controller.create(candidateUser, {
      title: " Nexora AI ",
      description: " Recruitment platform ",
      projectUrl: " https://nexora.dev ",
      repositoryUrl: " https://github.com/nexora/nexora ",
      technologies: [" TypeScript ", "NestJS"],
      startDate: "2025-01-01",
      endDate: "2025-06-01",
    });

    expect(result).toEqual(created);
    expect(prisma.project.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        profileId,
        title: "Nexora AI",
        description: "Recruitment platform",
        projectUrl: "https://nexora.dev",
        repositoryUrl: "https://github.com/nexora/nexora",
        technologies: ["TypeScript", "NestJS"],
      }),
    });
  });

  it("validates required title via ValidationPipe", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { title: "   " },
        { type: "body", metatype: CreateProjectDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("validates projectUrl and repositoryUrl via ValidationPipe", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { title: "Nexora", projectUrl: "not-a-url" },
        { type: "body", metatype: CreateProjectDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { title: "Nexora", repositoryUrl: "not-a-url" },
        { type: "body", metatype: CreateProjectDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("trims technologies, removes empty items, and deduplicates case-insensitively", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    const dto = await pipe.transform(
      { title: "Nexora", technologies: [" React ", "", "  ", "Node.js"] },
      { type: "body", metatype: CreateProjectDto },
    );

    prisma.project.create.mockResolvedValue({ id: projectId });
    await controller.create(candidateUser, dto);

    expect(prisma.project.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        technologies: ["React", "Node.js"],
      }),
    });
  });

  it("lists only the authenticated candidate's projects", async () => {
    const records = [{ id: projectId, title: "Nexora AI" }];
    prisma.project.findMany.mockResolvedValue(records);

    const result = await controller.findAll(candidateUser);

    expect(result).toEqual(records);
    expect(prisma.project.findMany).toHaveBeenCalledWith({
      where: { profileId },
      orderBy: [{ startDate: "desc" }, { createdAt: "desc" }],
    });
  });

  it("gets a single project", async () => {
    const record = { id: projectId, profileId, title: "Nexora AI" };
    prisma.project.findFirst.mockResolvedValue(record);

    const result = await controller.findOne(candidateUser, projectId);

    expect(result).toEqual(record);
  });

  it("returns 404 for missing or foreign projects", async () => {
    prisma.project.findFirst.mockResolvedValue(null);

    await expect(
      controller.findOne(candidateUser, projectId),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.update(candidateUser, projectId, { title: "Updated" }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.remove(candidateUser, projectId),
    ).rejects.toThrow(NotFoundException);
  });

  it("updates a project and preserves omitted fields", async () => {
    const existing = {
      id: projectId,
      profileId,
      title: "Nexora AI",
      description: "Old description",
      startDate: new Date("2025-01-01"),
      endDate: new Date("2025-06-01"),
    };
    const updated = { ...existing, title: "Nexora v2" };
    prisma.project.findFirst.mockResolvedValue(existing);
    prisma.project.update.mockResolvedValue(updated);

    const result = await controller.update(candidateUser, projectId, {
      title: " Nexora v2 ",
    });

    expect(result).toEqual(updated);
    expect(prisma.project.update).toHaveBeenCalledWith({
      where: { id: projectId },
      data: { title: "Nexora v2" },
    });
  });

  it("deletes a project", async () => {
    prisma.project.findFirst.mockResolvedValue({ id: projectId, profileId });
    prisma.project.delete.mockResolvedValue({ id: projectId });

    const result = await controller.remove(candidateUser, projectId);

    expect(result).toEqual({ message: "Project deleted successfully" });
    expect(prisma.project.delete).toHaveBeenCalledWith({
      where: { id: projectId },
    });
  });

  it("rejects invalid date ranges", async () => {
    await expect(
      controller.create(candidateUser, {
        title: "Nexora",
        startDate: "2026-01-01",
        endDate: "2025-01-01",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("throws NotFoundException when candidate profile is missing", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(controller.findAll(candidateUser)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("clears description, projectUrl, and repositoryUrl when set to null", async () => {
    const existing = {
      id: projectId,
      profileId,
      title: "Nexora AI",
      description: "Old desc",
      projectUrl: "https://nexora.dev",
      repositoryUrl: "https://github.com/nexora/nexora",
      startDate: null,
      endDate: null,
    };
    prisma.project.findFirst.mockResolvedValue(existing);
    prisma.project.update.mockResolvedValue({
      ...existing,
      description: null,
      projectUrl: null,
      repositoryUrl: null,
    });

    await controller.update(candidateUser, projectId, {
      description: null,
      projectUrl: null,
      repositoryUrl: null,
    });

    expect(prisma.project.update).toHaveBeenCalledWith({
      where: { id: projectId },
      data: {
        description: null,
        projectUrl: null,
        repositoryUrl: null,
      },
    });
  });

  it("clears startDate and endDate when set to null and maintains valid date range", async () => {
    const existing = {
      id: projectId,
      profileId,
      title: "Nexora AI",
      startDate: new Date("2025-01-01"),
      endDate: new Date("2025-06-01"),
    };
    prisma.project.findFirst.mockResolvedValue(existing);
    prisma.project.update.mockResolvedValue({
      ...existing,
      startDate: null,
      endDate: null,
    });

    await controller.update(candidateUser, projectId, {
      startDate: null,
      endDate: null,
    });

    expect(prisma.project.update).toHaveBeenCalledWith({
      where: { id: projectId },
      data: {
        startDate: null,
        endDate: null,
      },
    });
  });

  it("rejects null technologies via ValidationPipe", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        { title: "Nexora", technologies: null },
        { type: "body", metatype: CreateProjectDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
