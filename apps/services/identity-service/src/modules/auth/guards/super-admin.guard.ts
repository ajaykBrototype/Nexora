import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { AccountType } from "../../../generated/prisma/enums.js";

@Injectable()
export class SuperAdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<{ user?: { userId?: string; accountType?: string } }>();
    const user = request.user;

    if (!user) {
      throw new UnauthorizedException("Authentication required");
    }

    if (user.accountType !== AccountType.SUPER_ADMIN) {
      throw new ForbiddenException(
        "Only SUPER_ADMIN accounts can access this resource",
      );
    }

    return true;
  }
}
