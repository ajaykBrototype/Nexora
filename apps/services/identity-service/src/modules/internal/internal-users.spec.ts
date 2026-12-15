import {
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
  ValidationPipe,
  type ExecutionContext,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../database/prisma.service.js";
import { InternalServiceGuard } from "../auth/guards/internal-service.guard.js";
import { EmailService } from "../email/email.service.js";
import { BatchUsersDto } from "./dto/batch-users.dto.js";
import { SendRecruiterInviteDto } from "./dto/send-recruiter-invite.dto.js";
import { InternalUsersController } from "./internal-users.controller.js";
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

  describe("SendRecruiterInviteDto & InternalUsersController.sendRecruiterInvite", () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });

    it("accepts a valid recruiter invitation email request", async () => {
      const dto = await pipe.transform(
        {
          email: "recruiter@example.com",
          name: "Priya Nair",
          organizationName: "Nexora Corp",
          inviteUrl: "http://localhost:5173/company/invitations/accept?token=abc",
        },
        { type: "body", metatype: SendRecruiterInviteDto },
      );
      expect(dto.email).toBe("recruiter@example.com");
    });

    it("rejects missing/invalid email, missing name/organizationName, and invalid inviteUrl", async () => {
      await expect(
        pipe.transform(
          {
            email: "not-an-email",
            name: "Priya",
            organizationName: "Nexora",
            inviteUrl: "http://localhost:5173/accept?token=abc",
          },
          { type: "body", metatype: SendRecruiterInviteDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          {
            email: "recruiter@example.com",
            name: "",
            organizationName: "Nexora",
            inviteUrl: "http://localhost:5173/accept?token=abc",
          },
          { type: "body", metatype: SendRecruiterInviteDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          {
            email: "recruiter@example.com",
            name: "Priya",
            organizationName: "",
            inviteUrl: "http://localhost:5173/accept?token=abc",
          },
          { type: "body", metatype: SendRecruiterInviteDto },
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        pipe.transform(
          {
            email: "recruiter@example.com",
            name: "Priya",
            organizationName: "Nexora",
            inviteUrl: "not-a-url",
          },
          { type: "body", metatype: SendRecruiterInviteDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("sends recruiter invitation email through EmailService and propagates failures", async () => {
      const emailService = {
        sendRecruiterInvitationEmail: vi.fn().mockResolvedValue(undefined),
      };
      const controller = new InternalUsersController(
        {} as unknown as InternalUsersService,
        emailService as unknown as EmailService,
      );

      const payload = {
        email: "recruiter@example.com",
        name: "Priya Nair",
        organizationName: "Nexora Corp",
        inviteUrl: "http://localhost:5173/company/invitations/accept?token=abc",
      };

      const res = await controller.sendRecruiterInvite(payload);
      expect(emailService.sendRecruiterInvitationEmail).toHaveBeenCalledWith(
        payload,
      );
      expect(res).toEqual({ sent: true });

      emailService.sendRecruiterInvitationEmail.mockRejectedValueOnce(
        new InternalServerErrorException("Unable to send recruiter invitation email"),
      );
      await expect(controller.sendRecruiterInvite(payload)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it("rejects inviteUrl containing credentials or invalid FRONTEND_URL", async () => {
      const emailService = new EmailService();
      await expect(
        emailService.sendRecruiterInvitationEmail({
          email: "recruiter@example.com",
          name: "Priya",
          organizationName: "Nexora",
          inviteUrl:
            "http://user:pass@localhost:5173/company/invitations/accept?token=abc",
        }),
      ).rejects.toThrow("Invitation URL must not contain credentials");

      const prevUrl = process.env.FRONTEND_URL;
      process.env.FRONTEND_URL = "not-a-valid-url";
      try {
        await expect(
          emailService.sendRecruiterInvitationEmail({
            email: "recruiter@example.com",
            name: "Priya",
            organizationName: "Nexora",
            inviteUrl:
              "http://localhost:5173/company/invitations/accept?token=abc",
          }),
        ).rejects.toThrow("Invalid FRONTEND_URL configuration");
      } finally {
        if (prevUrl === undefined) {
          delete process.env.FRONTEND_URL;
        } else {
          process.env.FRONTEND_URL = prevUrl;
        }
      }
    });
  });
});
