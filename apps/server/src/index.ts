import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { auth } from "./lib/auth";

const app = new Hono();

app.use("*", cors({ origin: "*" }));

app.on(["POST", "GET"], "/api/auth/**", (c) => auth.handler(c.req.raw));

app.get("/", (c) => {
  return c.text("Hello Hono!");
});

app.get("/health", async (c) => {
  const db = drizzle(process.env.DATABASE_URL!);
  return c.json({
    status: "ok",
    db: (await db.execute(sql`SELECT 2+2`)).rows[0],
  });
});

export default app;
