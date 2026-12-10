import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node", // the tests only cover pure logic, so no browser/DOM is needed
  },
});
