declare namespace Cloudflare {
  interface Env {
    DB?: D1Database;
    RENDER_RUNTIME?: boolean;
    BUCKET?: R2Bucket;
  }
}
