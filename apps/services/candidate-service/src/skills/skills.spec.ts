import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ParseUUIDPipe,
  ValidationPipe,
} from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SkillsController } from "./skills.controller.js";
import { SkillsService } from "./skills.service.js";
import { CreateCandidateSkillDto } from "./dto/create-candidate-skill.dto.js";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "../auth/guards/candidate-role.guard.js";
import { ProficiencyLevel } from "../generated/prisma/enums.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("SkillsModule", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };
  const profileId = "22222222-2222-4222-8222-222222222222";
  const skillId = "33333333-3333-4333-8333-333333333333";

  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    candidateSkill: {
      findFirst: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let service: SkillsService;
  let controller: SkillsController;

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      candidateSkill: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new SkillsService(prisma as unknown as PrismaService);
    controller = new SkillsController(service);
  });

  it("applies JwtAuthGuard and CandidateRoleGuard on SkillsController", () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, SkillsController);
    expect(guards).toEqual([JwtAuthGuard, CandidateRoleGuard]);
  });

  it("creates a skill successfully with trimmed name", async () => {
    const created = {
      id: skillId,
      profileId,
      name: "TypeScript",
      proficiency: ProficiencyLevel.ADVANCED,
      yearsOfExperience: 4,
    };
    prisma.candidateSkill.findFirst.mockResolvedValue(null);
    prisma.candidateSkill.create.mockResolvedValue(created);

    const result = await controller.addSkill(candidateUser, {
      name: " TypeScript ",
      proficiency: ProficiencyLevel.ADVANCED,
      yearsOfExperience: 4,
    });

    expect(result).toEqual(created);
    expect(prisma.candidateSkill.create).toHaveBeenCalledWith({
      data: {
        profileId,
        name: "TypeScript",
        proficiency: ProficiencyLevel.ADVANCED,
        yearsOfExperience: 4,
      },
    });
  });

  it("rejects case-insensitive duplicate skill on create", async () => {
    prisma.candidateSkill.findFirst.mockResolvedValue({
      id: skillId,
      name: "typescript",
    });

    await expect(
      controller.addSkill(candidateUser, { name: "TypeScript" }),
    ).rejects.toThrow(ConflictException);
  });

  it("lists skills for the authenticated candidate", async () => {
    const skills = [{ id: skillId, profileId, name: "TypeScript" }];
    prisma.candidateSkill.findMany.mockResolvedValue(skills);

    const result = await controller.getMySkills(candidateUser);

    expect(result).toEqual(skills);
    expect(prisma.candidateSkill.findMany).toHaveBeenCalledWith({
      where: { profileId },
      orderBy: { createdAt: "desc" },
    });
  });

  it("updates an existing skill", async () => {
    const existing = { id: skillId, profileId, name: "TypeScript" };
    const updated = { ...existing, proficiency: ProficiencyLevel.EXPERT };
    prisma.candidateSkill.findFirst.mockResolvedValueOnce(existing);
    prisma.candidateSkill.update.mockResolvedValue(updated);

    const result = await controller.updateSkill(candidateUser, skillId, {
      proficiency: ProficiencyLevel.EXPERT,
    });

    expect(result).toEqual(updated);
    expect(prisma.candidateSkill.update).toHaveBeenCalledWith({
      where: { id: skillId },
      data: { proficiency: ProficiencyLevel.EXPERT },
    });
  });

  it("rejects case-insensitive duplicate skill name on update", async () => {
    prisma.candidateSkill.findFirst
      .mockResolvedValueOnce({ id: skillId, profileId, name: "TypeScript" })
      .mockResolvedValueOnce({ id: "other-id", profileId, name: "node.js" });

    await expect(
      controller.updateSkill(candidateUser, skillId, { name: "Node.js" }),
    ).rejects.toThrow(ConflictException);
  });

  it("deletes an existing skill", async () => {
    prisma.candidateSkill.findFirst.mockResolvedValue({
      id: skillId,
      profileId,
    });
    prisma.candidateSkill.delete.mockResolvedValue({ id: skillId });

    const result = await controller.deleteSkill(candidateUser, skillId);

    expect(result).toEqual({ message: "Skill deleted successfully" });
    expect(prisma.candidateSkill.delete).toHaveBeenCalledWith({
      where: { id: skillId },
    });
  });

  it("returns 404 when skill is missing or belongs to another candidate", async () => {
    prisma.candidateSkill.findFirst.mockResolvedValue(null);

    await expect(
      controller.updateSkill(candidateUser, skillId, { name: "Go" }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.deleteSkill(candidateUser, skillId),
    ).rejects.toThrow(NotFoundException);
  });

  it("throws NotFoundException when candidate profile is missing", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(controller.getMySkills(candidateUser)).rejects.toThrow(
      NotFoundException,
    );
  });

  it("rejects non-UUID skillId via ParseUUIDPipe and invalid DTO via ValidationPipe", async () => {
    const uuidPipe = new ParseUUIDPipe();
    await expect(
      uuidPipe.transform("not-a-uuid", { type: "param", data: "skillId" }),
    ).rejects.toThrow(BadRequestException);

    const validationPipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    await expect(
      validationPipe.transform(
        { name: "   ", yearsOfExperience: -1 },
        { type: "body", metatype: CreateCandidateSkillDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
