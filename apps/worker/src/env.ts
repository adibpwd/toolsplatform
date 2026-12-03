export type Bindings = {
  // TODO v1.0.1: aktifkan setelah binding R2/KV dibuat di wrangler.toml
  // UPLOADS: R2Bucket;
  // RATE_LIMIT: KVNamespace;
  WEB_URL: string;
  GOOGLE_VISION_API_KEY?: string;
  REMOVEBG_API_KEY?: string;
  OPENAI_API_KEY?: string;
};

export type AppEnv = { Bindings: Bindings };
