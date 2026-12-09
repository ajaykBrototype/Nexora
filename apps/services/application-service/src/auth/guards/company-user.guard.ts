import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { AuthenticatedUser } from "../interfaces/jwt-payload.interface.js";

@Injectable()
export class CompanyUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException("Authentication required");
    }

    if (user.accountType !== "COMPANY") {
      throw new ForbiddenException("Only company accounts can access this resource");
    }

    return true;
  }
}
