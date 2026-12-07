// Minimal lint: syntax-check every source JS/MJS file (no linter is configured in this project).
import { execFileSync } from "node:child_process"; import fs from "node:fs"; import path from "node:path";
let n = 0, bad = 0;
(function walk(d) { for (const f of fs.readdirSync(d)) { if (["node_modules", "dist", ".git"].includes(f)) continue; const p = path.join(d, f);
  if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(m?js|cjs)$/.test(f) && !p.includes("vendor")) { n++; try { execFileSync(process.execPath, ["--check", p], { stdio: "pipe" }); } catch (e) { bad++; console.error("SYNTAX ERROR in " + p + "\n" + String(e.stderr).split("\n").slice(0, 4).join("\n")); } } } })(process.cwd());
console.log(n + " files checked, " + bad + " with errors"); process.exit(bad ? 1 : 0);
