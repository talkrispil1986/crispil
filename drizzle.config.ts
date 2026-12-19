import { defineConfig } from "drizzle-kit";

// המבנה נוצר ממסד הנתונים דרך החיבור הישיר (בלי pooler), שמתאים לשינויי מבנה.
export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? "",
  },
  strict: true,
});
