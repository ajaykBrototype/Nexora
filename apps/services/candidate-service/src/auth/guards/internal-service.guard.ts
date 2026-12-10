import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { timingSafeEqual } from "node:crypto";

@Injectable()
export class InternalServiceGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expectedSecret = this.configService
      .get<string>("INTERNAL_SERVICE_SECRET")
      ?.trim();

    if (!expectedSecret) {
      throw new UnauthorizedException(
        "Internal service authentication is not configured",
      );
    }

    const request = context
      .switchToHttp()
      .getRequest<{ headers?: Record<string, string | string[] | undefined> }>();
    const rawHeader = request.headers?.["x-internal-service-secret"];
    const providedSecret = Array.isArray(rawHeader)
      ? rawHeader[0]?.trim()
      : rawHeader?.trim();

    if (!providedSecret) {
      throw new UnauthorizedException("Missing internal service credentials");
    }

    const expectedBuffer = Buffer.from(expectedSecret, "utf8");
    const providedBuffer = Buffer.from(providedSecret, "utf8");

    if (
      expectedBuffer.length !== providedBuffer.length ||
      !timingSafeEqual(expectedBuffer, providedBuffer)
    ) {
      throw new UnauthorizedException("Invalid internal service credentials");
    }

    return true;
  }
}
