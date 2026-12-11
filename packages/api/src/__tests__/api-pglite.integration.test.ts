import { beforeEach } from "bun:test";
import {
  bindPgliteApp,
  clearAuthUserCacheForTests,
  createPgliteTestHooks,
} from "../testing/test-kit";
import "./suites/pglite.suites";

beforeEach(() => {
  clearAuthUserCacheForTests();
});

const hooks = createPgliteTestHooks();
bindPgliteApp(hooks);
