// pacote 21 expects tar 7's Node streams. Adapt only its two tar call sites
// until the pinned OpenCode runtime pulls in a tar 8-aware pacote.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = new URL("../node_modules/pacote/", import.meta.url);
if (require("pacote/package.json").version !== "21.5.1" || require("tar/package.json").version !== "8.1.8") {
  throw new Error("Review pacote/tar compatibility before changing the runtime pins");
}

function patch(file, before, after) {
  const path = new URL(`lib/${file}`, root);
  const source = readFileSync(path, "utf8");
  if (source.includes(after)) return;
  if (!before || source.split(before).length !== 2) throw new Error(`Unexpected pacote source: ${file}`);
  writeFileSync(path, source.replace(before, after));
}

patch("dir.js", "tar.c(tarCreateOptions(this.package), files)",
  "require('node:stream').Readable.fromWeb(tar.c(tarCreateOptions(this.package), files))");

// Keep pacote's original entry filters, permission policy, and return metadata.
const fetcher = readFileSync(new URL("lib/fetcher.js", root), "utf8");
const extract = fetcher.match(/  #extract \(dest, tarball\) \{\n    const extractor = tar\.x\(this\.#tarxOptions\(\{ cwd: dest \}\)\)[\s\S]*?    tarball\.pipe\(extractor\)\n    return p\n  \}/)?.[0];
patch("fetcher.js", extract, `  async #extract (dest, tarball) {
    await tar.x({ ...this.#tarxOptions({ cwd: dest }), input: tarball })
    return {
      resolved: this.resolved,
      integrity: this.integrity && String(this.integrity),
      from: this.from,
    }
  }`);
