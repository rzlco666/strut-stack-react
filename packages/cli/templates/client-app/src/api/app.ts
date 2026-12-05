import { createStrutApp, type StrutModule } from "@strut/api";
// @strut:client:api-imports

export const APP_BRAND_NAME = "{{APP_NAME}}";

export function createClientModules(): StrutModule[] {
  return [
    // @strut:client:api-modules
  ];
}

export function createClientApp() {
  return createStrutApp({
    brandName: APP_BRAND_NAME,
    modules: createClientModules(),
  });
}
