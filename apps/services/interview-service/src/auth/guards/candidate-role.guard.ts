import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import type { AuthenticatedUser } from "../interfaces/jwt-payload.interface.js";

@Injectable()
export class CandidateRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;

    if (!user || user.accountType !== "CANDIDATE") {
      throw new ForbiddenException("Only candidate accounts can access this resource");
    }

    return true;
  }
}
