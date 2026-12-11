import { basename } from "node:path";
import {
  type CreateStrutAppOptions,
  createStrutAppProject,
} from "./commands/create";
import { type DbRlsOptions, runDbRls } from "./commands/db-rls";
import { ejectAdminPage } from "./commands/eject";
import { type GenCrudOptions, genCrud } from "./commands/gen-crud";
import { runUpgrade } from "./commands/upgrade";

interface ParsedArgs {
  positionals: string[];
  flags: Map<string, string | boolean>;
}

function parseLongFlag(
  token: string,
  next: string | undefined,
  flags: Map<string, string | boolean>,
): number {
  const eqIdx = token.indexOf("=");
  if (eqIdx > 2) {
    flags.set(token.slice(2, eqIdx), token.slice(eqIdx + 1));
    return 0;
  }
  const key = token.slice(2);
  if (next && !next.startsWith("-")) {
    flags.set(key, next);
    return 1;
  }
  flags.set(key, true);
  return 0;
}

export function parseCliArgs(argv: readonly string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags = new Map<string, string | boolean>();

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token) continue;
    if (token.startsWith("--")) {
      i += parseLongFlag(token, argv[i + 1], flags);
    } else if (token === "-h") {
      flags.set("help", true);
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function getStringFlag(
  flags: ReadonlyMap<string, string | boolean>,
  key: string,
): string | undefined {
  const value = flags.get(key);
  return typeof value === "string" ? value : undefined;
}

function getBoolFlag(
  flags: ReadonlyMap<string, string | boolean>,
  key: string,
): boolean {
  return flags.get(key) === true;
}

const HELP_TEXT = `Strut Stack CLI (@strut/cli)

Usage:
  strut create <dir> [--name "App Name"] [--slug app-slug] [--version "^0.2.0"] [--local-tarballs <dir>] [--registry <url>]
  strut gen:crud <slug> --fields "title:string,amount:money" [--dry-run] [--remove]
  strut db:rls [--dry-run] [--role strut_app]
  strut eject [page] <pageKey> [--dry-run]
  strut upgrade [--dry-run]
  strut --help
`;

function handleCreate(
  positionals: readonly string[],
  flags: ReadonlyMap<string, string | boolean>,
): number {
  const targetDir = positionals[1];
  if (!targetDir) {
    console.error(
      "Error: target directory is required. Usage: strut create <dir>",
    );
    return 1;
  }
  const createOpts: CreateStrutAppOptions = {
    targetDir,
    appName: getStringFlag(flags, "name") ?? basename(targetDir),
  };
  const slug = getStringFlag(flags, "slug");
  if (slug) createOpts.slug = slug;
  const version = getStringFlag(flags, "version");
  if (version) createOpts.strutVersion = version;
  const localTarballs = getStringFlag(flags, "local-tarballs");
  if (localTarballs) createOpts.localTarballsDir = localTarballs;
  const registry = getStringFlag(flags, "registry");
  if (registry) createOpts.registryUrl = registry;

  const result = createStrutAppProject(createOpts);
  console.log(
    `Created ${result.appName} (${result.slug}) in ${result.targetDir} (${result.filesCreated.length} files${result.offlineMode ? ", offline tarballs" : ""}).`,
  );
  return 0;
}

async function handleGenCrud(
  positionals: readonly string[],
  flags: ReadonlyMap<string, string | boolean>,
  cwd: string,
): Promise<number> {
  const name = positionals[1] ?? getStringFlag(flags, "name");
  if (!name) {
    console.error(
      "Error: resource slug is required. Usage: strut gen:crud <slug> --fields ...",
    );
    return 1;
  }
  const genOpts: GenCrudOptions = {
    cwd: getStringFlag(flags, "cwd") ?? cwd,
    name,
    dryRun: getBoolFlag(flags, "dry-run"),
    remove: getBoolFlag(flags, "remove"),
  };
  const fields = getStringFlag(flags, "fields");
  if (fields) genOpts.fields = fields;

  const result = await genCrud(genOpts);
  console.log(
    `${result.dryRun ? "[dry-run] " : ""}${result.action} CRUD "${result.slug}": ${result.files.join(", ")}`,
  );
  return 0;
}

export async function runCli(
  argv: readonly string[],
  cwd = process.cwd(),
): Promise<number> {
  const { positionals, flags } = parseCliArgs(argv);
  const command = positionals[0];

  if (!command || getBoolFlag(flags, "help") || command === "help") {
    console.log(HELP_TEXT);
    return 0;
  }

  switch (command) {
    case "create":
      return handleCreate(positionals, flags);
    case "gen:crud":
      return handleGenCrud(positionals, flags, cwd);

    case "db:rls": {
      const rlsOpts: DbRlsOptions = {
        cwd: getStringFlag(flags, "cwd") ?? cwd,
        dryRun: getBoolFlag(flags, "dry-run"),
      };
      const role = getStringFlag(flags, "role");
      if (role) rlsOpts.roleName = role;

      const result = await runDbRls(rlsOpts);
      if (result.dryRun) {
        console.log(result.statements.join("\n"));
      } else {
        console.log(
          `Applied RLS policies to ${result.tables.length} tables (${result.statements.length} statements).`,
        );
      }
      return 0;
    }

    case "eject": {
      const pageKey =
        positionals[1] === "page" ? positionals[2] : positionals[1];
      if (!pageKey) {
        console.error(
          "Error: admin page key is required. Usage: strut eject [page] <pageKey>",
        );
        return 1;
      }
      const result = await ejectAdminPage({
        cwd: getStringFlag(flags, "cwd") ?? cwd,
        pageKey,
        dryRun: getBoolFlag(flags, "dry-run"),
      });
      console.log(
        `${result.dryRun ? "[dry-run] " : ""}Ejected "${result.pageKey}" -> ${result.filePath} (registered=${String(result.registered)}).`,
      );
      return 0;
    }

    case "upgrade": {
      const result = await runUpgrade({
        cwd: getStringFlag(flags, "cwd") ?? cwd,
        dryRun: getBoolFlag(flags, "dry-run"),
      });
      for (const action of result.actions) {
        console.log(
          `[${action.status}] ${action.file} (${action.check}): ${action.detail}`,
        );
      }
      return 0;
    }

    default: {
      console.error(`Unknown command: ${command}\n\n${HELP_TEXT}`);
      return 1;
    }
  }
}

if (import.meta.main) {
  runCli(process.argv.slice(2))
    .then((code) => {
      process.exit(code);
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`strut error: ${message}`);
      process.exit(1);
    });
}
