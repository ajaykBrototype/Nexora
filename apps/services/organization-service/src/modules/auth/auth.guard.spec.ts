import { describe, it, expect, beforeEach } from 'vitest';
import { ExecutionContext, ForbiddenException, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CompanyUserGuard } from '../../common/guards/company-user.guard.js';
import { SuperAdminGuard } from '../../common/guards/super-admin.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';
import { OrganizationAccessGuard } from '../../common/guards/organization-access.guard.js';
import { JwtStrategy } from '../../common/strategies/jwt.strategy.js';
import { OrganizationMemberRole } from '../../generated/prisma/enums.js';

describe('Auth & Authorization Guards (Phase 2)', () => {
  describe('JwtStrategy', () => {
    let jwtStrategy: JwtStrategy;

    beforeEach(() => {
      const mockConfigService = {
        getOrThrow: () => 'test-secret',
        get: () => undefined,
      } as any;
      jwtStrategy = new JwtStrategy(mockConfigService);
    });

    it('should validate and map payload to AuthenticatedUser when exp is present', async () => {
      const payload = {
        sub: 'user-123',
        email: 'admin@company.com',
        accountType: 'COMPANY',
        sessionId: 'session-456',
        exp: Math.floor(Date.now() / 1000) + 900,
      };

      const result = await jwtStrategy.validate(payload);
      expect(result).toEqual({
        userId: 'user-123',
        email: 'admin@company.com',
        accountType: 'COMPANY',
        sessionId: 'session-456',
      });
    });

    it('should throw UnauthorizedException if exp is missing', async () => {
      const payloadWithoutExp = {
        sub: 'user-123',
        email: 'admin@company.com',
        accountType: 'COMPANY',
        sessionId: 'session-456',
        // missing exp
      } as any;

      await expect(jwtStrategy.validate(payloadWithoutExp)).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw UnauthorizedException if required claims are missing', async () => {
      const invalidPayload = {
        sub: 'user-123',
        email: 'admin@company.com',
        exp: Math.floor(Date.now() / 1000) + 900,
        // missing accountType & sessionId
      } as any;

      await expect(jwtStrategy.validate(invalidPayload)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('CompanyUserGuard', () => {
    let guard: CompanyUserGuard;

    beforeEach(() => {
      guard = new CompanyUserGuard();
    });

    it('should allow COMPANY account type', () => {
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: '1', email: 'test@co.com', accountType: 'COMPANY', sessionId: 's1' },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should reject CANDIDATE account type with 403 Forbidden', () => {
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: '2', email: 'candidate@test.com', accountType: 'CANDIDATE', sessionId: 's2' },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should throw 401 Unauthorized if user is not attached to request', () => {
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({}),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });
  });

  describe('SuperAdminGuard', () => {
    let guard: SuperAdminGuard;

    beforeEach(() => {
      guard = new SuperAdminGuard();
    });

    it('should allow SUPER_ADMIN account type', () => {
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'admin-1', email: 'sa@nexora.com', accountType: 'SUPER_ADMIN', sessionId: 's-admin' },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should reject non-superadmin accounts (COMPANY / CANDIDATE)', () => {
      const context = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { userId: 'user-1', email: 'company@nexora.com', accountType: 'COMPANY', sessionId: 's-1' },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('RolesGuard', () => {
    let reflector: Reflector;
    let guard: RolesGuard;

    beforeEach(() => {
      reflector = new Reflector();
      guard = new RolesGuard(reflector);
    });

    it('should allow request when no roles metadata is defined', () => {
      reflector.getAllAndOverride = () => undefined;
      const context = {
        getHandler: () => {},
        getClass: () => {},
      } as unknown as ExecutionContext;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should allow request when organization member has the required role', () => {
      reflector.getAllAndOverride = () => [OrganizationMemberRole.OWNER];
      const context = {
        getHandler: () => {},
        getClass: () => {},
        switchToHttp: () => ({
          getRequest: () => ({
            organizationMember: { role: OrganizationMemberRole.OWNER, isActive: true },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(guard.canActivate(context)).toBe(true);
    });

    it('should reject request when organization member has insufficient role', () => {
      reflector.getAllAndOverride = () => [OrganizationMemberRole.OWNER];
      const context = {
        getHandler: () => {},
        getClass: () => {},
        switchToHttp: () => ({
          getRequest: () => ({
            organizationMember: { role: OrganizationMemberRole.MEMBER, isActive: true },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should reject request when organization member is inactive', () => {
      reflector.getAllAndOverride = () => [OrganizationMemberRole.OWNER];
      const context = {
        getHandler: () => {},
        getClass: () => {},
        switchToHttp: () => ({
          getRequest: () => ({
            organizationMember: { role: OrganizationMemberRole.OWNER, isActive: false },
          }),
        }),
      } as unknown as ExecutionContext;

      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('OrganizationAccessGuard (IDOR Prevention & Multi-Org Handling)', () => {
    it('should resolve membership by explicit route parameter and attach context', async () => {
      const mockPrisma = {
        organizationMember: {
          findUnique: async () => ({
            id: 'mem-1',
            organizationId: 'org-123',
            identityUserId: 'user-1',
            role: OrganizationMemberRole.OWNER,
            isActive: true,
            organization: { id: 'org-123', legalName: 'Acme Corp' },
          }),
        },
      } as any;

      const guard = new OrganizationAccessGuard(mockPrisma);
      const req: any = {
        user: { userId: 'user-1' },
        params: { organizationId: 'org-123' },
        headers: {},
      };

      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      const allowed = await guard.canActivate(context);
      expect(allowed).toBe(true);
      expect(req.organizationId).toBe('org-123');
      expect(req.organization.legalName).toBe('Acme Corp');
    });

    it('should resolve membership when user has exactly one active membership on /me routes', async () => {
      const mockPrisma = {
        organizationMember: {
          findMany: async () => [
            {
              id: 'mem-1',
              organizationId: 'org-123',
              identityUserId: 'user-1',
              role: OrganizationMemberRole.OWNER,
              isActive: true,
              organization: { id: 'org-123', legalName: 'Single Org Corp' },
            },
          ],
        },
      } as any;

      const guard = new OrganizationAccessGuard(mockPrisma);
      const req: any = {
        user: { userId: 'user-1' },
        params: {},
        headers: {},
      };

      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      const allowed = await guard.canActivate(context);
      expect(allowed).toBe(true);
      expect(req.organizationId).toBe('org-123');
      expect(req.organization.legalName).toBe('Single Org Corp');
    });

    it('should throw 404 NotFoundException when user has zero active memberships on /me routes', async () => {
      const mockPrisma = {
        organizationMember: {
          findMany: async () => [],
        },
      } as any;

      const guard = new OrganizationAccessGuard(mockPrisma);
      const req: any = {
        user: { userId: 'user-without-org' },
        params: {},
        headers: {},
      };

      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).rejects.toThrow(NotFoundException);
    });

    it('should throw 409 ConflictException when user has multiple active memberships on /me routes without target context', async () => {
      const mockPrisma = {
        organizationMember: {
          findMany: async () => [
            {
              id: 'mem-1',
              organizationId: 'org-1',
              identityUserId: 'user-multi',
              role: OrganizationMemberRole.OWNER,
              isActive: true,
              organization: { id: 'org-1', legalName: 'Org One' },
            },
            {
              id: 'mem-2',
              organizationId: 'org-2',
              identityUserId: 'user-multi',
              role: OrganizationMemberRole.ADMIN,
              isActive: true,
              organization: { id: 'org-2', legalName: 'Org Two' },
            },
          ],
        },
      } as any;

      const guard = new OrganizationAccessGuard(mockPrisma);
      const req: any = {
        user: { userId: 'user-multi' },
        params: {},
        headers: {},
      };

      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).rejects.toThrow(
        'Multiple active organization memberships found. Please specify target organization context.',
      );
    });

    it('should allow user with multiple memberships if explicit x-organization-id header is provided', async () => {
      const mockPrisma = {
        organizationMember: {
          findUnique: async () => ({
            id: 'mem-2',
            organizationId: 'org-2',
            identityUserId: 'user-multi',
            role: OrganizationMemberRole.ADMIN,
            isActive: true,
            organization: { id: 'org-2', legalName: 'Org Two' },
          }),
        },
      } as any;

      const guard = new OrganizationAccessGuard(mockPrisma);
      const req: any = {
        user: { userId: 'user-multi' },
        params: {},
        headers: { 'x-organization-id': 'org-2' },
      };

      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      const allowed = await guard.canActivate(context);
      expect(allowed).toBe(true);
      expect(req.organizationId).toBe('org-2');
    });

    it('should reject access with 404 if user is not a member of target organization (preventing IDOR)', async () => {
      const mockPrisma = {
        organizationMember: {
          findUnique: async () => null,
        },
      } as any;

      const guard = new OrganizationAccessGuard(mockPrisma);
      const req: any = {
        user: { userId: 'attacker-user' },
        params: { organizationId: 'victim-org-456' },
        headers: {},
      };

      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).rejects.toThrow(NotFoundException);
    });

    it('should reject access with 403 if user membership is deactivated', async () => {
      const mockPrisma = {
        organizationMember: {
          findUnique: async () => ({
            id: 'mem-2',
            organizationId: 'org-123',
            identityUserId: 'user-1',
            role: OrganizationMemberRole.MEMBER,
            isActive: false,
          }),
        },
      } as any;

      const guard = new OrganizationAccessGuard(mockPrisma);
      const req: any = {
        user: { userId: 'user-1' },
        params: { organizationId: 'org-123' },
        headers: {},
      };

      const context = {
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });
  });
});
