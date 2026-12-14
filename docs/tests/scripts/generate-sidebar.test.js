import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import tap from "tap";

const generator = fileURLToPath(
  new URL("../../scripts/generate-sidebar.mjs", import.meta.url)
);

tap.test(
  "API sidebar links retain their concept names on native paths",
  async (t) => {
    const docs = t.testdir({
      ".vitepress": {},
      concepts: {
        spies: {
          "index.md": "# Spies\n",
          api: {
            "index.md": [
              "## Methods",
              "- [`calledWith`](./called-with)",
              "- [`calledOnce`][called-once]",
              "",
              "## Properties",
              "- [`callCount`](./call-count)",
              "- [`firstCall`][first-call]",
              "",
              "[called-once]: ./called-once",
              "[first-call]: ./first-call"
            ].join("\n")
          }
        },
        matchers: {
          "index.md": "# Matchers\n",
          api: {
            "index.md": [
              "- [`has`](./has)",
              "- [`hasNested`][has-nested]",
              "",
              "[has-nested]: ./has-nested"
            ].join("\n")
          }
        },
        "fake-timers": {}
      }
    });

    const generated = spawnSync(process.execPath, [generator], {
      cwd: docs,
      encoding: "utf8"
    });
    t.equal(generated.status, 0, generated.stderr);
    if (generated.status !== 0) return;

    const outputPath = path.join(docs, ".vitepress", "sidebar.mjs");
    const { default: sidebar } = await import(pathToFileURL(outputPath).href);
    const spyApi = sidebar["/concepts/spies/"][0].items.find(
      (item) => item.text === "API"
    );
    const matcherApi = sidebar["/concepts/matchers/"][0].items.find(
      (item) => item.text === "API"
    );

    t.same(
      spyApi.items
        .find((item) => item.text === "Methods")
        .items.map((item) => item.link),
      ["/concepts/spies/api/called-with", "/concepts/spies/api/called-once"]
    );
    t.same(
      spyApi.items
        .find((item) => item.text === "Properties")
        .items.map((item) => item.link),
      ["/concepts/spies/api/call-count", "/concepts/spies/api/first-call"]
    );
    t.same(
      matcherApi.items[0].items.map((item) => item.link),
      ["/concepts/matchers/api/has", "/concepts/matchers/api/has-nested"]
    );
    t.notMatch(readFileSync(outputPath, "utf8"), /\/concepts\/undefined\//);
  }
);
