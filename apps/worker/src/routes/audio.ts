import { Hono } from "hono";
import type { AppEnv } from "../env";

export const audioRoutes = new Hono<AppEnv>();

// TODO v1.0.6: POST /api/audio/transcribe — upload -> OpenAI Whisper -> teks
audioRoutes.post("/transcribe", (c) => c.json({ error: "not_implemented" }, 501));
