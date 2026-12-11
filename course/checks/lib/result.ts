export type CheckResult = { id: string; pass: boolean; message: string; note?: string };

export function result(id: string, message = ""): CheckResult {
  return { id, pass: message === "", message };
}
