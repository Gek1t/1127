import { isIP } from "node:net";

export function requestClient(req: Request, render = false) {
  if (!render) return req.headers.get("cf-connecting-ip") || "local";
  const client = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return client && isIP(client) ? client : "local";
}
