import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const dir = await mkdtemp(join(tmpdir(), "rim-glass-"));
const outfile = join(dir, "displacement.mjs");

await build({
  entryPoints: ["src/glass/displacement.ts"],
  outfile,
  bundle: true,
  format: "esm",
  platform: "neutral",
});

const { fillDisplacementMap, roundedRectSdf } = await import(pathToFileURL(outfile).href);

const map = fillDisplacementMap(240, 120, 16, 18);
const center = ((60 * 240) + 120) * 4;
const left = ((60 * 240) + 2) * 4;

const centerNeutral = map.data[center] === 128 && map.data[center + 1] === 128;
const leftBent = map.data[left] !== 128 || map.data[left + 1] !== 128;
const inside = roundedRectSdf(120, 60, 240, 120, 16) < 0;
const outside = roundedRectSdf(0, 0, 240, 120, 16) > 0;

await rm(dir, { recursive: true, force: true });

if (!centerNeutral || !leftBent || !inside || !outside) {
  console.error({ centerNeutral, leftBent, inside, outside, leftR: map.data[left] });
  process.exit(1);
}

console.log("lens map ok", { leftR: map.data[left], leftG: map.data[left + 1] });
