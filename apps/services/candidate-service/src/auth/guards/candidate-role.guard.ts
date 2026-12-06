import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";

import type { AuthenticatedUser } from "../interfaces/jwt-payload.interface.js";

interface AuthenticatedRequest {
  user?: AuthenticatedUser;
}

@Injectable()
export class CandidateRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (request.user?.accountType !== "CANDIDATE") {
      throw new ForbiddenException("Only candidate accounts can access this resource");
    }

    return true;
  }
}
