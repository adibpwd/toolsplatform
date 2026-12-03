import ky from "ky";

export const api = ky.create({
  prefix: "/api",
  timeout: 30_000,
  retry: 0,
});
