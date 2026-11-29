import type {
  ApiKeyDto,
  AppSettings,
  CreateApiKeyInput,
  CreateApiKeyResponse,
  UpdateAppSettingsInput,
} from "@strut/core";

export interface SettingsRepository {
  get(): Promise<AppSettings>;
  update(input: UpdateAppSettingsInput): Promise<AppSettings>;
  listApiKeys(): Promise<ApiKeyDto[]>;
  createApiKey(
    input: CreateApiKeyInput,
    createdBy: string,
  ): Promise<CreateApiKeyResponse>;
  revokeApiKey(id: string): Promise<boolean>;
}
