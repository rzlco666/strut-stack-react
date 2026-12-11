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
  get(workspaceId: string): Promise<Result<AppSettings, DbError>>;
  update(
    workspaceId: string,
    input: UpdateAppSettingsInput,
    knownCurrent?: AppSettings,
  ): Promise<Result<AppSettings, DbError>>;
  listApiKeys(workspaceId: string): Promise<Result<ApiKeyDto[], DbError>>;
  createApiKey(
    workspaceId: string,
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<Result<CreateApiKeyResponse, DbError>>;
  revokeApiKey(
    workspaceId: string,
    id: string,
  ): Promise<Result<boolean, DbError>>;
}
