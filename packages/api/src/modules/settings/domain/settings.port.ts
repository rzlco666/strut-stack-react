import type {
  ApiKeyDto,
  AppSettings,
  CreateApiKeyInput,
  CreateApiKeyResponse,
  Result,
  UpdateAppSettingsInput,
} from "@strut/core";
import type { DbError } from "../../../lib/domain-error";

export interface SettingsRepository {
  get(): Promise<Result<AppSettings, DbError>>;
  update(input: UpdateAppSettingsInput): Promise<Result<AppSettings, DbError>>;
  listApiKeys(): Promise<Result<ApiKeyDto[], DbError>>;
  createApiKey(
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<Result<CreateApiKeyResponse, DbError>>;
  revokeApiKey(id: string): Promise<Result<boolean, DbError>>;
}
