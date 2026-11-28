import type { Survey } from "../app/lib";

const CACHE_TTL_MS = 60_000;

interface CacheEntry<T> {
  value: T;
  timestamp: number;
}

let surveysEntry: CacheEntry<Survey[]> | null = null;
let adminEntry: CacheEntry<boolean> | null = null;
let surveysInflight: Promise<Survey[]> | null = null;
let adminInflight: Promise<boolean> | null = null;

function isFresh<T>(entry: CacheEntry<T> | null, now = Date.now()): boolean {
  return entry !== null && now - entry.timestamp < CACHE_TTL_MS;
}

export function getCachedSurveys(now = Date.now()): Survey[] | null {
  return isFresh(surveysEntry, now) ? surveysEntry!.value : null;
}

export function setCachedSurveys(items: Survey[], now = Date.now()): void {
  surveysEntry = { value: items, timestamp: now };
}

export function getCachedSurveyAdmin(now = Date.now()): boolean | null {
  return isFresh(adminEntry, now) ? adminEntry!.value : null;
}

export function setCachedSurveyAdmin(isAdmin: boolean, now = Date.now()): void {
  adminEntry = { value: isAdmin, timestamp: now };
}

export function resetSurveysCache(): void {
  surveysEntry = null;
  adminEntry = null;
  surveysInflight = null;
  adminInflight = null;
}

export function fetchPublicSurveysCached(force = false): Promise<Survey[]> {
  const cached = !force ? getCachedSurveys() : null;
  if (cached) return Promise.resolve(cached);
  if (surveysInflight) return surveysInflight;
  surveysInflight = fetch("/api/surveys", { credentials: "include" })
    .then(async (res) => {
      if (!res.ok) throw new Error("请求失败");
      const data = (await res.json()) as Survey[];
      setCachedSurveys(data);
      return data;
    })
    .finally(() => {
      surveysInflight = null;
    });
  return surveysInflight;
}

export function fetchSurveyAdminCached(force = false): Promise<boolean> {
  const cached = !force ? getCachedSurveyAdmin() : null;
  if (cached !== null) return Promise.resolve(cached);
  if (adminInflight) return adminInflight;
  adminInflight = fetch("/api/auth", { credentials: "include" })
    .then(async (res) => {
      if (!res.ok) return false;
      const data = (await res.json()) as { admin?: boolean };
      const isAdmin = Boolean(data?.admin);
      setCachedSurveyAdmin(isAdmin);
      return isAdmin;
    })
    .catch(() => false)
    .finally(() => {
      adminInflight = null;
    });
  return adminInflight;
}

export function prefetchSurveysWorkspace(): void {
  if (typeof window === "undefined") return;
  void fetchPublicSurveysCached().catch(() => {});
  void fetchSurveyAdminCached().catch(() => {});
}
