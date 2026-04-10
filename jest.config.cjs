/** @type {import('jest').Config} */
const config = {
  preset: "ts-jest/presets/default-esm",
  setupFiles: ["<rootDir>/tests/helpers/jest-globals-setup.ts"],
  verbose: false,
  testEnvironment: "node",
  extensionsToTreatAsEsm: [".ts"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.js$": "$1",
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        useESM: true,
        tsconfig: "<rootDir>/tests/tsconfig.json",
      },
    ],
  },
  testMatch: ["<rootDir>/tests/**/*.ts"],
  testPathIgnorePatterns: [
    "<rootDir>/tests/helpers",
    "<rootDir>/tests/artifacts",
    "<rootDir>/tests/.*integration.*",
  ],
  rootDir: "./",
  collectCoverage: false,
  coverageDirectory: "<rootDir>/coverage",
  collectCoverageFrom: ["<rootDir>/src/**/*.ts", "!<rootDir>/src/**/*.d.ts"],
  modulePathIgnorePatterns: [
    "<rootDir>/experiments",
    "<rootDir>/lib",
    "<rootDir>/package",
    "<rootDir>/tests/artifacts",
  ],
  testTimeout: 10000,
  snapshotFormat: {
    escapeString: true,
    printBasicPrototype: true,
  },
  prettierPath: require.resolve("prettier-2"),
};

module.exports = config;
