import { execFileSync } from "node:child_process";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const dry = process.argv.includes("--dry-run");
const file = "roy-test.local.json";
const name = "roy-delivery-test";
const cli = "node_modules/wrangler/bin/wrangler.js";
function run(args, capture = false) {
  return execFileSync(process.execPath, [cli, ...args], {
    stdio: capture ? ["inherit", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
  });
}
const ask = async (s) => {
  const ui = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await ui.question(s + " ")).trim();
  } finally {
    ui.close();
  }
};
{
  let id = "00000000-0000-0000-0000-000000000000";
  let vars = { MODE: "test", TEAM: "", AUD: "", ADMINS: "", CONTACT: "" };
  if (!dry) {
    if (!process.env.CLOUDFLARE_API_TOKEN) run(["login"]);
    run(["whoami"]);
    if (
      (await ask("Confirm the selected account and test deployment (yes):")) !==
      "yes"
    )
      throw Error("Canceled");
    const list = () =>
      JSON.parse(run(["d1", "list", "--json"], true)).find(
        (x) => x.name === name,
      );
    let db = list();
    if (!db) {
      run(["d1", "create", name, "--no-update-config"]);
      db = list();
    }
    if (!db?.uuid) throw Error("Cannot verify test database");
    id = db.uuid;
    if (existsSync(file)) {
      const previous = JSON.parse(readFileSync(file, "utf8"));
      if (previous.d1_databases[0].database_id !== id)
        throw Error("Different database. Check the selected account.");
      const { TEAM, AUD, ADMINS } = previous.vars;
      Object.assign(vars, { TEAM, AUD, ADMINS });
    }
    if ((await ask("Cloudflare Access configured? (yes/no)")) === "yes") {
      const team = (await ask("Team slug:")).toLowerCase();
      const aud = await ask("Access Application Audience (AUD):");
      const admin = await ask("Admin email:");
      if (
        !/^[a-z0-9-]+$/.test(team) ||
        !/^([a-f0-9]{64})$/i.test(aud) ||
        !/^\S+@\S+\.\S+$/.test(admin)
      )
        throw Error("Invalid Access settings");
      Object.assign(vars, { TEAM: team, AUD: aud, ADMINS: admin });
    }
  }
  const config = {
    name,
    main: "worker.js",
    rules: [{ type: "Text", globs: ["**/*.sql"], fallthrough: true }],
    compatibility_date: "2026-04-01",
    workers_dev: true,
    preview_urls: false,
    assets: {
      directory: "./public",
      binding: "ASSETS",
      run_worker_first: true,
    },
    vars,
    d1_databases: [{ binding: "DB", database_name: name, database_id: id }],
  };
  const path = dry ? ".wrangler/test-dry.json" : file;
  if (dry) {
    mkdirSync(".wrangler", { recursive: true });
    config.main = "../worker.js";
    config.assets.directory = "../public";
  }
  writeFileSync(path, JSON.stringify(config, null, 2), { mode: 0o600 });
  if (!dry)
    run([
      "d1",
      "execute",
      name,
      "--config",
      path,
      "--remote",
      "--file=schema.sql",
      "--yes",
    ]);
  run(["deploy", "--config", path, ...(dry ? ["--dry-run"] : [])]);
  if (!dry && !vars.AUD)
    console.log(
      "Locked. Enable Cloudflare Access for the workers.dev address and run npm run deploy:test again.",
    );
}
