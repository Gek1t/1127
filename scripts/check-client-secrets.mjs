import { readdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const bank = JSON.parse(await readFile("question-bank.json", "utf8"));
async function scan(p) {
  for (const d of await readdir(p, { withFileTypes: true })) {
    const f = p + "/" + d.name;
    if (d.isDirectory()) await scan(f);
    else if (f.endsWith(".js")) {
      const s = await readFile(f, "utf8");
      assert.ok(
        !s.includes("dummy-salt-for-unknown-user"),
        "server auth code leaked to client",
      );
      assert.ok(
        !s.includes('"correct":'),
        "question answer data leaked to client",
      );
      for (const q of bank)
        assert.ok(
          !s.includes(q.title),
          "full bank question leaked into browser bundle: " + q.id,
        );
    }
  }
}
await scan("dist/client");
console.log(
  "PASS: built browser bundles contain no question-answer objects or server password implementation.",
);
