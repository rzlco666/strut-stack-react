import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { loadStrutConfig } from "../config";
import { insertLineBeforeMarker, removeExactLine } from "../utils/markers";
import {
  parseFieldsString,
  slugToCamel,
  slugToPascal,
  slugToSnake,
  slugToTitle,
  validateSlug,
} from "../utils/naming";
import {
  renderClientApiModuleFile,
  renderClientPageFile,
  renderClientSchemaFile,
} from "./gen-crud-templates";

export interface GenCrudOptions {
  cwd: string;
  name: string;
  fields?: string;
  dryRun?: boolean;
  remove?: boolean;
}

export interface GenCrudResult {
  slug: string;
  action: "generated" | "removed";
  dryRun: boolean;
  files: string[];
  updatedFiles: string[];
}

interface MarkerPatch {
  filePath: string;
  marker: string;
  line: string;
}

function applyMarkerPatches(
  cwd: string,
  patches: readonly MarkerPatch[],
  mode: "insert" | "remove",
  dryRun: boolean,
): string[] {
  const fileContents = new Map<string, string>();
  const changedFiles = new Set<string>();

  for (const patch of patches) {
    if (!existsSync(patch.filePath)) {
      continue;
    }
    const current =
      fileContents.get(patch.filePath) ?? readFileSync(patch.filePath, "utf8");
    const result =
      mode === "insert"
        ? insertLineBeforeMarker(current, patch.marker, patch.line)
        : removeExactLine(current, patch.line);
    if (result.changed) {
      fileContents.set(patch.filePath, result.content);
      changedFiles.add(patch.filePath);
    }
  }

  if (!dryRun) {
    for (const filePath of changedFiles) {
      const next = fileContents.get(filePath);
      if (next !== undefined) {
        writeFileSync(filePath, next, "utf8");
      }
    }
  }

  return Array.from(changedFiles).map((filePath) =>
    relative(cwd, filePath).replace(/\\/g, "/"),
  );
}

export async function genCrud(options: GenCrudOptions): Promise<GenCrudResult> {
  const cwd = resolve(options.cwd);
  const dryRun = Boolean(options.dryRun);
  const remove = Boolean(options.remove);
  const slug = validateSlug(options.name);
  const camel = slugToCamel(slug);
  const pascal = slugToPascal(slug);
  const snake = slugToSnake(slug);
  const title = slugToTitle(slug);
  const config = await loadStrutConfig(cwd);

  const schemaPath = resolve(cwd, config.paths.schema);
  const schemaModulePath = resolve(
    dirname(schemaPath),
    `modules/${slug}.schema.ts`,
  );
  const apiAppPath = resolve(cwd, config.paths.apiApp);
  const apiModulePath = resolve(
    cwd,
    config.paths.modulesDir,
    `${slug}.module.ts`,
  );
  const pagePath = resolve(cwd, config.paths.pagesDir, `${pascal}Page.tsx`);
  const webAppPath = resolve(
    dirname(resolve(cwd, config.paths.pagesDir)),
    "App.tsx",
  );

  const patches: MarkerPatch[] = [
    {
      filePath: schemaPath,
      marker: "// @strut:client:schema-exports",
      line: `export * from "./modules/${slug}.schema";`,
    },
    {
      filePath: schemaPath,
      marker: "// @strut:client:rls-tables",
      line: `"${snake}",`,
    },
    {
      filePath: apiAppPath,
      marker: "// @strut:client:api-imports",
      line: `import { ${camel}Module } from "./modules/${slug}.module";`,
    },
    {
      filePath: apiAppPath,
      marker: "// @strut:client:api-modules",
      line: `${camel}Module,`,
    },
    {
      filePath: webAppPath,
      marker: "// @strut:client:page-imports",
      line: `import { ${pascal}Page } from "./pages/${pascal}Page";`,
    },
    {
      filePath: webAppPath,
      marker: "// @strut:client:nav-items",
      line: `{ key: "${slug}", label: "${title}", path: "/${slug}", permission: "${slug}:read" },`,
    },
    {
      filePath: webAppPath,
      marker: "// @strut:client:page-routes",
      line: `"/${slug}": ${pascal}Page,`,
    },
  ];

  const targetFiles = [schemaModulePath, apiModulePath, pagePath];
  const relTargetFiles = targetFiles.map((filePath) =>
    relative(cwd, filePath).replace(/\\/g, "/"),
  );

  if (remove) {
    const updatedFiles = applyMarkerPatches(cwd, patches, "remove", dryRun);
    if (!dryRun) {
      for (const filePath of targetFiles) {
        if (existsSync(filePath)) {
          rmSync(filePath, { force: true });
        }
      }
    }
    return {
      slug,
      action: "removed",
      dryRun,
      files: relTargetFiles,
      updatedFiles,
    };
  }

  const fields = parseFieldsString(options.fields ?? "");
  const schemaContent = renderClientSchemaFile(slug, fields);
  const apiContent = renderClientApiModuleFile(slug, fields);
  const pageContent = renderClientPageFile(slug, fields);

  if (!dryRun) {
    for (const [filePath, content] of [
      [schemaModulePath, schemaContent],
      [apiModulePath, apiContent],
      [pagePath, pageContent],
    ] as const) {
      mkdirSync(dirname(filePath), { recursive: true });
      writeFileSync(filePath, content, "utf8");
    }
  }

  const updatedFiles = applyMarkerPatches(cwd, patches, "insert", dryRun);

  return {
    slug,
    action: "generated",
    dryRun,
    files: relTargetFiles,
    updatedFiles,
  };
}
