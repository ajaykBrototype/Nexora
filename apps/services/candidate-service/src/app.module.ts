import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { DatabaseModule } from "./database/database.module.js";
import { CandidateModule } from "./candidate/candidate.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { EducationModule } from "./education/education.module.js";
import { SkillsModule } from "./skills/skills.module.js";
import { ExperienceModule } from "./experience/experience.module.js";
import { ProjectsModule } from "./projects/projects.module.js";
import { CertificationsModule } from "./certifications/certifications.module.js";
import { StorageModule } from "./storage/storage.module.js";
import { ResumesModule } from "./resumes/resumes.module.js";
import { PreferencesModule } from "./preferences/preferences.module.js";
import { InternalModule } from "./internal/internal.module.js";
import { SavedJobsModule } from "./saved-jobs/saved-jobs.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ".env",
    }),
    DatabaseModule,
    AuthModule,
    CandidateModule,
    EducationModule,
    SkillsModule,
    ExperienceModule,
    ProjectsModule,
    CertificationsModule,
    StorageModule,
    ResumesModule,
    PreferencesModule,
    InternalModule,
    SavedJobsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
