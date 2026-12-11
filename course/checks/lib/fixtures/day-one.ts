import board from "./day-one.json";

export function dayOne(): typeof board {
  return structuredClone(board);
}
