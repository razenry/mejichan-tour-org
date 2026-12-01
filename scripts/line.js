const fs = require("fs");
const file = process.argv[2] || "app/admin/matches/page.tsx";
const start = Number(process.argv[3] || 450);
const end = Number(process.argv[4] || 460);
const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
const out = [];
for (let i = start - 1; i < Math.min(end, lines.length); i++) {
  out.push(String(i + 1).padStart(5) + "|" + lines[i]);
}
console.log(out.join("\n"));
console.log("TOTAL=" + lines.length);
