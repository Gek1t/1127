import test from "node:test";
import assert from "node:assert/strict";
import {
  buildClearCookie,
  buildSessionCookie,
  isAccountAdmin,
  isHttpsRequest,
  isOriginAllowed,
} from "./request-security";

test("isOriginAllowed accepts same-origin and reverse-proxied host, rejects foreign origins", () => {
  const localUrl = new URL("http://127.0.0.1:3000/api/club/account/login");
  const sameOriginReq = new Request(localUrl, {
    method: "POST",
    headers: { origin: "http://127.0.0.1:3000" },
  });
  assert.equal(isOriginAllowed(sameOriginReq, localUrl), true);

  const proxiedReq = new Request(localUrl, {
    method: "POST",
    headers: {
      origin: "https://ais-dev-preview.example.run.app",
      "x-forwarded-host": "ais-dev-preview.example.run.app",
      "x-forwarded-proto": "https",
    },
  });
  assert.equal(isOriginAllowed(proxiedReq, localUrl), true);
  assert.equal(isHttpsRequest(proxiedReq, localUrl), true);

  const proxiedNoForwardHostReq = new Request(localUrl, {
    method: "POST",
    headers: {
      origin: "https://ais-dev-preview.example.run.app",
      referer: "https://ais-dev-preview.example.run.app/#login",
      "sec-fetch-site": "same-origin",
    },
  });
  assert.equal(isOriginAllowed(proxiedNoForwardHostReq, localUrl), true);
  assert.equal(isHttpsRequest(proxiedNoForwardHostReq, localUrl), true);

  const foreignReq = new Request(localUrl, {
    method: "POST",
    headers: {
      origin: "https://evil.example.com",
      "x-forwarded-host": "ais-dev-preview.example.run.app",
      "x-forwarded-proto": "https",
      "sec-fetch-site": "cross-site",
    },
  });
  assert.equal(isOriginAllowed(foreignReq, localUrl), false);
});

test("buildSessionCookie emits Partitioned SameSite=None over HTTPS and SameSite=Lax over local HTTP", () => {
  const localUrl = new URL("http://localhost:3000/api/club/account/login");
  const localReq = new Request(localUrl);
  const localCookie = buildSessionCookie("iot_member", "tok123", 600, localReq, localUrl);
  assert.match(localCookie, /iot_member=tok123/);
  assert.match(localCookie, /HttpOnly/);
  assert.match(localCookie, /SameSite=Lax/);
  assert.doesNotMatch(localCookie, /Secure/);

  const httpsReq = new Request(localUrl, {
    headers: { "x-forwarded-proto": "https" },
  });
  const httpsCookie = buildSessionCookie("iot_member", "tok123", 600, httpsReq, localUrl);
  assert.match(httpsCookie, /HttpOnly/);
  assert.match(httpsCookie, /Secure/);
  assert.match(httpsCookie, /SameSite=None/);
  assert.match(httpsCookie, /Partitioned/);

  const cleared = buildClearCookie("iot_member", httpsReq, localUrl);
  assert.match(cleared, /Max-Age=0/);
  assert.match(cleared, /SameSite=None/);
});

test("isAccountAdmin queries club_admins safely and handles missing table gracefully", async () => {
  const presentDb = {
    prepare: () => ({
      bind: () => ({
        first: async () => ({ account_id: "u1" }),
      }),
    }),
  } as unknown as D1Database;
  assert.equal(await isAccountAdmin(presentDb, "u1"), true);
  assert.equal(await isAccountAdmin(presentDb, null), false);

  const legacyDb = {
    prepare: () => ({
      bind: () => ({
        first: async () => {
          throw new Error("D1_ERROR: no such table: club_admins");
        },
      }),
    }),
  } as unknown as D1Database;
  assert.equal(await isAccountAdmin(legacyDb, "u1"), false);
});
