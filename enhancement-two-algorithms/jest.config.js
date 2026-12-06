// Jest configuration. next/jest wires up the same compiler Next.js uses, so
// tests can import components and modules exactly as the app does.
const nextJest = require("next/jest");

const createJestConfig = nextJest({ dir: "./" });

module.exports = createJestConfig({
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.js"],
  testMatch: ["<rootDir>/__tests__/**/*.test.js"],
  collectCoverageFrom: ["lib/**/*.js", "app/**/*.js", "!app/layout.js"],
});
