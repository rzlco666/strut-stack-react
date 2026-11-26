# Mobile Expansion Blueprint (`apps/mobile` / `@strut/mobile`)

Strut Stack is structured so an Expo React Native app (`apps/mobile`) can be added without modifying `@strut/api` or duplicating domain contracts.

## 1. Stack

- **Runtime**: Expo (SDK 53+) + React Native + TypeScript
- **Styling**: NativeWind v4 consuming `@strut/tokens`
- **UI**: React Native Reusables (tailored to `@strut/tokens` radii & colors)
- **Auth**: `@better-auth/expo` connecting to `@strut/api` (`/api/auth/*`)

## 2. Direct Package Reuse

- **`@strut/tokens`**: Import `accentPalettes`, `radii`, `springs`, `typography`, `THEMES`, `ACCENTS`, `LOCALES`.
- **`@strut/core`**:
  - Zod v4 schemas (`StrutRecordSchema`, `CreateRecordInputSchema`, `RecordsQuerySchema`, etc.)
  - i18n (`createTranslator`, `formatCurrencyUSD`, `formatDate`)
  - RBAC (`hasPermission`, `resolveEffectivePermissions`)
  - Hooks (`createStrutHooks(mobileApiClient)`)
  - Preferences store (`createPreferencesStore(asyncStorageAdapter)`)

## 3. AsyncStorage Adapter Example

```ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createPreferencesStore, PREFERENCE_KEYS } from "@strut/core";

const memCache = new Map<string, string>();
export async function hydratePreferences() {
  const entries = await AsyncStorage.multiGet(Object.values(PREFERENCE_KEYS));
  for (const [k, v] of entries) if (v !== null) memCache.set(k, v);
}

export const mobilePreferencesStore = createPreferencesStore({
  getItem: (key) => memCache.get(key) ?? null,
  setItem: (key, value) => {
    memCache.set(key, value);
    void AsyncStorage.setItem(key, value);
  },
});
```

## 4. API & Auth Notes

- Point `mobileApiClient` to `EXPO_PUBLIC_API_URL` (`@strut/api` already supports cookie + bearer session resolution via Better Auth).
- No changes required in `packages/api` or `packages/db`.
