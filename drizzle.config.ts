import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "d1",
  schema: "./drizzle/schema.ts",
  out: "./drizzle/migrations/d1",
  driver: "d1",
});