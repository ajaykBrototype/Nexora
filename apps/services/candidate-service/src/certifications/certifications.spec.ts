import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from "@nestjs/common";
import { describe, expect, it, vi, beforeEach } from "vitest";

import { CertificationsController } from "./certifications.controller.js";
import { CertificationsService } from "./certifications.service.js";
import { CreateCertificationDto } from "./dto/create-certification.dto.js";
import type { PrismaService } from "../database/prisma.service.js";
import type { AuthenticatedUser } from "../auth/interfaces/jwt-payload.interface.js";

describe("CertificationsModule", () => {
  const candidateUser: AuthenticatedUser = {
    userId: "11111111-1111-4111-8111-111111111111",
    email: "candidate@nexora.dev",
    accountType: "CANDIDATE",
  };

  const profileId = "22222222-2222-4222-8222-222222222222";
  const certificationId = "33333333-3333-4333-8333-333333333333";

  let prisma: {
    candidateProfile: { findUnique: ReturnType<typeof vi.fn> };
    certification: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
  };
  let service: CertificationsService;
  let controller: CertificationsController;

  beforeEach(() => {
    prisma = {
      candidateProfile: {
        findUnique: vi.fn().mockResolvedValue({ id: profileId }),
      },
      certification: {
        create: vi.fn(),
        findMany: vi.fn(),
        findFirst: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };
    service = new CertificationsService(prisma as unknown as PrismaService);
    controller = new CertificationsController(service);
  });

  it("creates a certification successfully with trimmed strings", async () => {
    const created = {
      id: certificationId,
      profileId,
      name: "AWS Solutions Architect",
      issuingOrganization: "Amazon Web Services",
      issueDate: new Date("2025-01-01"),
      expiryDate: new Date("2028-01-01"),
      credentialId: "AWS-123",
      credentialUrl: "https://aws.amazon.com/verification",
    };
    prisma.certification.create.mockResolvedValue(created);

    const result = await controller.create(candidateUser, {
      name: " AWS Solutions Architect ",
      issuingOrganization: " Amazon Web Services ",
      issueDate: "2025-01-01",
      expiryDate: "2028-01-01",
      credentialId: " AWS-123 ",
      credentialUrl: " https://aws.amazon.com/verification ",
    });

    expect(result).toEqual(created);
    expect(prisma.certification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        profileId,
        name: "AWS Solutions Architect",
        issuingOrganization: "Amazon Web Services",
        credentialId: "AWS-123",
        credentialUrl: "https://aws.amazon.com/verification",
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
        { name: "   ", issuingOrganization: "" },
        { type: "body", metatype: CreateCertificationDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it("validates credentialUrl via ValidationPipe and trims surrounding spaces", async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    await expect(
      pipe.transform(
        {
          name: "AWS",
          issuingOrganization: "Amazon",
          credentialUrl: "not-a-url",
        },
        { type: "body", metatype: CreateCertificationDto },
      ),
    ).rejects.toThrow(BadRequestException);

    const dto = await pipe.transform(
      {
        name: "AWS",
        issuingOrganization: "Amazon",
        credentialUrl: " https://aws.amazon.com/verification ",
      },
      { type: "body", metatype: CreateCertificationDto },
    );

    prisma.certification.create.mockResolvedValue({ id: certificationId });
    await controller.create(candidateUser, dto);

    expect(prisma.certification.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        credentialUrl: "https://aws.amazon.com/verification",
      }),
    });
  });

  it("lists certifications for the authenticated candidate", async () => {
    const records = [{ id: certificationId, name: "AWS Solutions Architect" }];
    prisma.certification.findMany.mockResolvedValue(records);

    const result = await controller.findAll(candidateUser);

    expect(result).toEqual(records);
    expect(prisma.certification.findMany).toHaveBeenCalledWith({
      where: { profileId },
      orderBy: [{ issueDate: "desc" }, { createdAt: "desc" }],
    });
  });

  it("gets a single certification", async () => {
    const record = { id: certificationId, profileId, name: "AWS" };
    prisma.certification.findFirst.mockResolvedValue(record);

    const result = await controller.findOne(candidateUser, certificationId);

    expect(result).toEqual(record);
  });

  it("returns 404 for missing or foreign certifications", async () => {
    prisma.certification.findFirst.mockResolvedValue(null);

    await expect(
      controller.findOne(candidateUser, certificationId),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.update(candidateUser, certificationId, { name: "Updated" }),
    ).rejects.toThrow(NotFoundException);
    await expect(
      controller.remove(candidateUser, certificationId),
    ).rejects.toThrow(NotFoundException);
  });

  it("updates a certification and preserves omitted fields", async () => {
    const existing = {
      id: certificationId,
      profileId,
      name: "AWS",
      issuingOrganization: "Amazon",
      issueDate: new Date("2025-01-01"),
      expiryDate: new Date("2028-01-01"),
    };
    const updated = { ...existing, name: "AWS Pro" };
    prisma.certification.findFirst.mockResolvedValue(existing);
    prisma.certification.update.mockResolvedValue(updated);

    const result = await controller.update(candidateUser, certificationId, {
      name: " AWS Pro ",
    });

    expect(result).toEqual(updated);
    expect(prisma.certification.update).toHaveBeenCalledWith({
      where: { id: certificationId },
      data: { name: "AWS Pro" },
    });
  });

  it("clears optional fields when set to null", async () => {
    const existing = {
      id: certificationId,
      profileId,
      name: "AWS",
      issuingOrganization: "Amazon",
      issueDate: new Date("2025-01-01"),
      expiryDate: new Date("2028-01-01"),
      credentialId: "AWS-123",
      credentialUrl: "https://aws.amazon.com",
    };
    prisma.certification.findFirst.mockResolvedValue(existing);
    prisma.certification.update.mockResolvedValue({
      ...existing,
      issueDate: null,
      expiryDate: null,
      credentialId: null,
      credentialUrl: null,
    });

    await controller.update(candidateUser, certificationId, {
      issueDate: null,
      expiryDate: null,
      credentialId: null,
      credentialUrl: null,
    });

    expect(prisma.certification.update).toHaveBeenCalledWith({
      where: { id: certificationId },
      data: {
        issueDate: null,
        expiryDate: null,
        credentialId: null,
        credentialUrl: null,
      },
    });
  });

  it("deletes a certification", async () => {
    prisma.certification.findFirst.mockResolvedValue({
      id: certificationId,
      profileId,
    });
    prisma.certification.delete.mockResolvedValue({ id: certificationId });

    const result = await controller.remove(candidateUser, certificationId);

    expect(result).toEqual({ message: "Certification deleted successfully" });
    expect(prisma.certification.delete).toHaveBeenCalledWith({
      where: { id: certificationId },
    });
  });

  it("rejects invalid date ranges on create and update", async () => {
    await expect(
      controller.create(candidateUser, {
        name: "AWS",
        issuingOrganization: "Amazon",
        issueDate: "2026-01-01",
        expiryDate: "2025-01-01",
      }),
    ).rejects.toThrow(BadRequestException);

    prisma.certification.findFirst.mockResolvedValue({
      id: certificationId,
      profileId,
      name: "AWS",
      issuingOrganization: "Amazon",
      issueDate: new Date("2025-01-01"),
      expiryDate: new Date("2028-01-01"),
    });

    await expect(
      controller.update(candidateUser, certificationId, {
        expiryDate: "2024-01-01",
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it("throws NotFoundException when candidate profile is missing", async () => {
    prisma.candidateProfile.findUnique.mockResolvedValue(null);

    await expect(controller.findAll(candidateUser)).rejects.toThrow(
      NotFoundException,
    );
  });
});
