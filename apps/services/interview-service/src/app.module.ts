import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./auth/auth.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { IntegrationsModule } from "./integrations/integrations.module.js";
import { InterviewsModule } from "./interviews/interviews.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    DatabaseModule,
    AuthModule,
    IntegrationsModule,
    InterviewsModule,
  ],
})
export class AppModule {}
