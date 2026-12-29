import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const vendorsDir = join(root, "vendors");
const scriptsDir = join(root, "scripts");

mkdirSync(vendorsDir, { recursive: true });

const vendorFiles = [
  ["alpinejs", "dist/cdn.min.js", "alpine.min.js"],
  ["sweetalert2", "dist/sweetalert2.all.min.js", "sweetalert2.all.min.js"],
  ["@supabase/supabase-js", "dist/umd/supabase.js", "supabase.js"],
  ["html2pdf.js", "dist/html2pdf.bundle.min.js", "html2pdf.bundle.min.js"],
];

for (const [packageName, source, output] of vendorFiles) {
  const sourcePath = join(root, "node_modules", packageName, source);
  if (!existsSync(sourcePath)) {
    throw new Error(
      `Vendor source not found: ${sourcePath}. Run "pnpm install" first.`,
    );
  }
  copyFileSync(sourcePath, join(vendorsDir, output));
  console.log(`Copied vendors/${output}`);
}

const envPath = join(root, ".env");
if (existsSync(envPath) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(envPath);
}

const config = {
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseAnonKey: process.env.SUPABASE_ANON_KEY || "",
};
const serializedConfig = JSON.stringify(config)
  .replaceAll("<", "\\u003c")
  .replaceAll("\u2028", "\\u2028")
  .replaceAll("\u2029", "\\u2029");
writeFileSync(
  join(vendorsDir, "config.js"),
  `window.__ABSSENSI_CONFIG__ = ${serializedConfig};\n`,
);
console.log("Generated vendors/config.js");

const tailwindResult = spawnSync(
  process.execPath,
  [
    join(root, "node_modules", "tailwindcss", "lib", "cli.js"),
    "--config",
    join(root, "tailwind.config.cjs"),
    "--input",
    join(scriptsDir, "tailwind.input.css"),
    "--output",
    join(vendorsDir, "tailwind.css"),
    "--minify",
  ],
  { cwd: root, stdio: "inherit" },
);

if (tailwindResult.error) throw tailwindResult.error;
if (tailwindResult.status !== 0) process.exit(tailwindResult.status ?? 1);
console.log("Built vendors/tailwind.css");
