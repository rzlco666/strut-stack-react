export { type AppDeps, type AppType, createApp } from "./app";
export {
  createHealthHandler,
  createJsonLogger,
  registerGracefulShutdown,
  requestIdMiddleware,
} from "./batteries/observability";
export { createStrutApp } from "./kernel/create-strut-app";
export {
  createDefaultStrutPorts,
  type PublicSettingsConfig,
  type StrutAppOptions,
  type StrutModule,
  type StrutModuleContext,
  type StrutPorts,
} from "./kernel/module";
export { parseEnv } from "./lib/env";
export {
  composeModules,
  coreAdminModuleIds,
  createStandardModuleRegistry,
  enterpriseModuleIds,
} from "./modules/registry";
