import { Hono } from "hono";
import type { AppEnv } from "../env";

export const imageRoutes = new Hono<AppEnv>();

// TODO v1.0.3: POST /api/image/ocr — upload -> Google Vision / Tesseract -> teks
imageRoutes.post("/ocr", (c) => c.json({ error: "not_implemented" }, 501));

// TODO v1.0.4: POST /api/image/bg-remove — upload -> remove.bg -> PNG hasil
imageRoutes.post("/bg-remove", (c) => c.json({ error: "not_implemented" }, 501));
