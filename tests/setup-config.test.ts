import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import config from "../vitest.config";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));

describe("desk setup", () => {
  it("starts dev through the exact-port launcher", () => {
    expect(pkg.scripts.dev).toBe("node scripts/dev.mjs");
  });

  it("gives slow first-run tests 30 seconds", () => {
    expect(config.test?.testTimeout).toBe(30000);
  });
});

describe("codespace set-up", () => {
  const container = JSON.parse(readFileSync(".devcontainer/devcontainer.json", "utf8"));
  const command: string = container.postCreateCommand;

  it("pre-installs both assistants' editor extensions by their marketplace ids", () => {
    expect(container.customizations?.vscode?.extensions).toEqual(["anthropic.claude-code", "openai.chatgpt"]);
  });

  it("installs the packages first, then Claude Code's terminal tool, and a failed download cannot fail it", () => {
    const install = "curl -fsSL https://claude.ai/install.sh | bash";
    expect(command.startsWith("npm install && ")).toBe(true);
    expect(command.indexOf(install)).toBeGreaterThan(command.indexOf("npm install"));
    expect(command.slice(command.indexOf(install) + install.length)).toMatch(/^\s*\|\|\s*echo /);
  });

  it("does not install Codex's terminal tool", () => {
    expect(command).not.toMatch(/codex/i);
  });

  it("forwards the board's port with a label and a pop-up", () => {
    expect(container.forwardPorts).toEqual([3000]);
    expect(container.portsAttributes?.["3000"]).toEqual({ label: "Ticket board", onAutoForward: "notify" });
  });
});
