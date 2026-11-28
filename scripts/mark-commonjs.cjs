require("node:fs").writeFileSync("lib/cjs/package.json", JSON.stringify({ type: "commonjs" }) + "\n");
