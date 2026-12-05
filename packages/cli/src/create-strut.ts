import { runCli } from "./index";

if (import.meta.main) {
  const rawArgs = process.argv.slice(2);
  const args =
    rawArgs.length === 0 || rawArgs.includes("--help") || rawArgs.includes("-h")
      ? ["--help"]
      : ["create", ...rawArgs];

  runCli(args)
    .then((code) => {
      process.exit(code);
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`create-strut error: ${message}`);
      process.exit(1);
    });
}
