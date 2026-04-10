import { jest as jestGlobals } from "@jest/globals";

(globalThis as typeof globalThis & { jest: typeof jestGlobals }).jest =
  jestGlobals;
