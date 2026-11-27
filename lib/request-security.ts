const firstHeaderValue = (value: string | null) =>
  value?.split(",")[0]?.trim() || "";

export function isHttpsRequest(req: Request, url: URL): boolean {
  const forwardedProto = firstHeaderValue(req.headers.get("x-forwarded-proto")).toLowerCase();
  const origin = req.headers.get("origin") || "";
  const referer = req.headers.get("referer") || "";
  return (
    url.protocol === "https:" ||
    forwardedProto === "https" ||
    origin.startsWith("https://") ||
    referer.startsWith("https://")
  );
}

export function isOriginAllowed(req: Request, url: URL): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  if (origin === url.origin) return true;

  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(origin);
  } catch {
    return false;
  }

  const forwardedHost = firstHeaderValue(req.headers.get("x-forwarded-host")).toLowerCase();
  const host = firstHeaderValue(req.headers.get("host")).toLowerCase();
  const expectedProto = isHttpsRequest(req, url) ? "https:" : url.protocol;
  const originHost = parsedOrigin.host.toLowerCase();

  if (forwardedHost && originHost === forwardedHost && parsedOrigin.protocol === expectedProto) {
    return true;
  }
  if (host && originHost === host && parsedOrigin.protocol === expectedProto) {
    return true;
  }

  // Behind a local reverse proxy that rewrites Host to localhost/127.0.0.1 without X-Forwarded-Host,
  // trust browser-enforced Fetch Metadata only when Sec-Fetch-Site is strictly "same-origin".
  const secFetchSite = (req.headers.get("sec-fetch-site") || "").trim().toLowerCase();
  if (secFetchSite === "same-origin") {
    const referer = req.headers.get("referer");
    if (!referer) return true;
    try {
      return new URL(referer).origin === parsedOrigin.origin;
    } catch {
      return false;
    }
  }

  return false;
}

export function buildSessionCookie(
  name: string,
  value: string,
  maxAgeSeconds: number,
  req: Request,
  url: URL,
): string {
  const secure = isHttpsRequest(req, url);
  const attrs = secure
    ? "Path=/; HttpOnly; Secure; SameSite=None; Partitioned"
    : "Path=/; HttpOnly; SameSite=Lax";
  return `${name}=${value}; ${attrs}; Max-Age=${maxAgeSeconds}`;
}

export function buildClearCookie(name: string, req: Request, url: URL): string {
  return buildSessionCookie(name, "", 0, req, url);
}

export async function isAccountAdmin(
  db: D1Database,
  accountId: string | null | undefined,
): Promise<boolean> {
  if (!accountId) return false;
  try {
    const row = await db
      .prepare("SELECT account_id FROM club_admins WHERE account_id=?")
      .bind(accountId)
      .first<{ account_id: string }>();
    return !!row;
  } catch (error) {
    if (/no such table/i.test(String(error))) return false;
    throw error;
  }
}
