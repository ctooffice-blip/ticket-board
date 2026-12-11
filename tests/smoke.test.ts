import { expect, it, vi } from "vitest";

it("can read the root for a Training even when the health route needs work", async () => {
  const { fetchPage } = await import("../scripts/serve-board");
  const fetchLocal = vi.fn(async () => new Response("<h1>Board</h1>"));
  expect(await fetchPage("http://localhost", "check", fetchLocal)).toEqual({ status: 200, html: "<h1>Board</h1>" });
  expect(fetchLocal.mock.calls).toHaveLength(1);
});

it("waits for healthy JSON before the smoke command reads the board", async () => {
  const { fetchPage } = await import("../scripts/serve-board");
  const fetchLocal = vi.fn(async () => Response.json({ ok: false }));
  expect(await fetchPage("http://localhost", "smoke", fetchLocal)).toBeNull();
  expect(fetchLocal.mock.calls).toHaveLength(1);
});
