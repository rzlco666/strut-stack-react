import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const DIST = join(import.meta.dir, "../../apps/web/dist");

export type BundleReport = {
  distExists: boolean;
  assets: { name: string; rawBytes: number; gzipBytes: number }[];
  totalRaw: number;
  totalGzip: number;
};

export function reportBundle(): BundleReport {
  const assetsDir = join(DIST, "assets");
  if (!existsSync(assetsDir)) {
    return {
      distExists: false,
      assets: [],
      totalRaw: 0,
      totalGzip: 0,
    };
  }
  const assets: BundleReport["assets"] = [];
  let totalRaw = 0;
  let totalGzip = 0;
  for (const name of readdirSync(assetsDir)) {
    if (!(name.endsWith(".js") || name.endsWith(".css"))) {
      continue;
    }
    const p = join(assetsDir, name);
    const rawBytes = statSync(p).size;
    const gzipBytes = gzipSync(readFileSync(p)).length;
    assets.push({ name, rawBytes, gzipBytes });
    totalRaw += rawBytes;
    totalGzip += gzipBytes;
  }
  assets.sort((a, b) => b.gzipBytes - a.gzipBytes);
  return { distExists: true, assets, totalRaw, totalGzip };
}

if (import.meta.main) {
  const r = reportBundle();
  if (!r.distExists) {
    console.error("apps/web/dist missing; run bun run build first");
    process.exit(1);
  }
  for (const a of r.assets) {
    console.log(`${a.name}\t${a.rawBytes}\t${a.gzipBytes}`);
  }
  console.log(`total\t${r.totalRaw}\t${r.totalGzip}`);
}
