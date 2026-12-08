import { PartialType } from "@nestjs/mapped-types";

import { UpsertPreferencesDto } from "./upsert-preferences.dto.js";

export class UpdatePreferencesDto extends PartialType(UpsertPreferencesDto) {}
