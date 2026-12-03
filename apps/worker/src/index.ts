import { Hono } from "hono";
import type { AppEnv } from "./env";
import { imageRoutes } from "./routes/image";
import { audioRoutes } from "./routes/audio";

export type { Bindings } from "./env";

const app = new Hono<AppEnv>();

app.get("/api/health", (c) => c.json({ ok: true, name: "toolsplatform" }));
app.route("/api/image", imageRoutes);
app.route("/api/audio", audioRoutes);
app.notFound((c) => c.json({ error: "not_found" }, 404));

export default app;
