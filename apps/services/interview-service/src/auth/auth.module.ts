import { Module } from "@nestjs/common";
import { PassportModule } from "@nestjs/passport";
import { JwtStrategy } from "./strategies/jwt.strategy.js";
import { JwtAuthGuard } from "./guards/jwt-auth.guard.js";
import { CandidateRoleGuard } from "./guards/candidate-role.guard.js";
import { CompanyUserGuard } from "./guards/company-user.guard.js";

@Module({
  imports: [PassportModule.register({ defaultStrategy: "jwt" })],
  providers: [JwtStrategy, JwtAuthGuard, CandidateRoleGuard, CompanyUserGuard],
  exports: [PassportModule, JwtAuthGuard, CandidateRoleGuard, CompanyUserGuard],
})
export class AuthModule {}
