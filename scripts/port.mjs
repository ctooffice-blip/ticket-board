import { createServer } from "node:net";

export function parsePort(value = "3000") {
  const port = Number(value);
  if (!/^\d+$/.test(value) || port < 1 || port > 65535) {
    throw new Error("PORT must be a whole number from 1 to 65535.");
  }
  return port;
}

export function busyMessage(port) {
  const suggestion = port + 100;
  return `Port ${port} is busy. Start the board on a free one: PORT=${suggestion} npm run dev, then open port ${suggestion}.`;
}

function tryListen(port, host) {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", error => {
      reject(error.code === "EADDRINUSE" ? new Error(busyMessage(port)) : error);
    });
    server.listen(port, host, () => server.close(error => error ? reject(error) : resolve()));
  });
}

// A program can hold the port on every address or on 127.0.0.1 only; check both.
export async function checkPort(port) {
  await tryListen(port);
  await tryListen(port, "127.0.0.1");
}
