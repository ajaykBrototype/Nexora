import { Injectable } from "@nestjs/common";
import { PrismaService } from "./database/prisma.service.js";

@Injectable()
export class AppService {
  constructor(private readonly prisma: PrismaService) {}

  async getHealth() {
    let database = "disconnected";
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = "connected";
    } catch {
      database = "disconnected";
    }

    return {
      service: process.env.SERVICE_NAME ?? "application-service",
      status: database === "connected" ? "ok" : "degraded",
      database,
      timestamp: new Date().toISOString(),
    };
  }
}
