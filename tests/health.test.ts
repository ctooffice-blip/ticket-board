import { expect, it } from "vitest";

it("serves a healthy response", async () => {
  const { GET } = await import("../app/api/health/route");
  expect(await GET().json()).toEqual({ ok: true });
});
