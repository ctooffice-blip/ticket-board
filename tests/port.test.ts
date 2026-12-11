import { once } from "node:events";
import { createServer, type AddressInfo } from "node:net";
import { expect, it } from "vitest";

const loadPort = () => import("../scripts/port.mjs");

it("defaults to 3000 and accepts whole ports from 1 through 65535", async () => {
  const { parsePort } = await loadPort();
  expect(parsePort(undefined)).toBe(3000);
  expect(parsePort("1")).toBe(1);
  expect(parsePort("65535")).toBe(65535);
});

it("rejects malformed or out-of-range ports with one plain message", async () => {
  const { parsePort } = await loadPort();
  for (const value of ["", " ", "0", "-1", "3.5", "1e2", "abc", "65536"]) {
    expect(() => parsePort(value)).toThrow(/^PORT must be a whole number from 1 to 65535\.$/);
  }
});

it("suggests the busy port plus 100", async () => {
  const { busyMessage } = await loadPort();
  expect(busyMessage(3000)).toBe("Port 3000 is busy. Start the board on a free one: PORT=3100 npm run dev, then open port 3100.");
  expect(busyMessage(4500)).toBe("Port 4500 is busy. Start the board on a free one: PORT=4600 npm run dev, then open port 4600.");
});

it("reports a port that another program holds on 127.0.0.1 only", async () => {
  const { checkPort, busyMessage } = await loadPort();
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  try {
    await expect(checkPort(port)).rejects.toThrow(busyMessage(port));
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

it("reports an occupied port and releases a free port after checking", async () => {
  const { checkPort, busyMessage } = await loadPort();
  const server = createServer().listen(0);
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  try {
    await expect(checkPort(port)).rejects.toThrow(busyMessage(port));
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
  await checkPort(port);
  await checkPort(port);
});
