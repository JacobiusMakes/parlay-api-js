import "server-only";
import { fictionalBoard, makeReader } from "./scores.mjs";

const mode = process.env.PARLAY_SCORECARD_MODE || "fictional";
const read = makeReader(mode, process.env.PARLAYAPI_KEY);

export function getBoard(example) {
  return mode === "fictional" ? fictionalBoard(example) : read();
}
