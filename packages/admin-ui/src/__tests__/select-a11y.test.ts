import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import ts from "typescript";
import { fieldControl } from "../../../../scripts/gen-crud/templates-web-helpers";

const REPO_ROOT = resolve(import.meta.dir, "../../../..");
const BASE_SELECT_PATH = "packages/ui-web/src/primitives/Select.tsx";
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", "__tests__"]);
const SOURCE_EXTS = [".tsx", ".ts", ".jsx", ".js"];
const FIELD_CONTAINERS = new Set(["FormField", "SettingRow"]);
const LABEL_TAGS = new Set(["label", "span", "p"]);

function loadI18nDict(relPath: string): Map<string, string> {
  const content = readFileSync(resolve(REPO_ROOT, relPath), "utf8");
  const out = new Map<string, string>();
  const re = /^\s*"([^"]+)":\s*"([^"]*)"/gm;
  for (let m = re.exec(content); m !== null; m = re.exec(content)) {
    const k = m[1];
    const v = m[2];
    if (k !== undefined && v !== undefined) out.set(k, v);
  }
  return out;
}

const EN_KEYS = loadI18nDict("packages/core/src/i18n/en.ts");
const ID_KEYS = loadI18nDict("packages/core/src/i18n/id.ts");

function walkSourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkSourceFiles(full));
    } else if (SOURCE_EXTS.some((ext) => full.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function discoverRoots(root: string): string[] {
  const roots: string[] = [];
  for (const top of ["apps", "packages", "scripts", "templates"]) {
    const full = join(root, top);
    if (existsSync(full)) roots.push(full);
  }
  return roots;
}

function normalizeSpecifier(fromFile: string, spec: string): string {
  if (spec === "@strut/ui-web" || spec.startsWith("@strut/ui-web/")) {
    return spec;
  }
  if (spec.startsWith(".")) {
    const base = dirname(fromFile.replace(/\\/g, "/"));
    const joined = posix.normalize(posix.join(base, spec));
    return joined.replace(/\.(tsx|ts|jsx|js)$/, "");
  }
  return spec;
}

function isStrutSelectSpecifier(fromFile: string, spec: string): boolean {
  const norm = normalizeSpecifier(fromFile, spec);
  return (
    norm === "@strut/ui-web" ||
    norm.startsWith("@strut/ui-web/") ||
    norm === "packages/ui-web/src/primitives/Select" ||
    norm.endsWith("/primitives/Select")
  );
}

interface Bindings {
  direct: Set<string>;
  namespaces: Set<string>;
  hasTranslator: boolean;
}

function recordNamedImports(
  nb: ts.NamedImports,
  tracked: boolean,
  direct: Set<string>,
): boolean {
  let hasTranslator = false;
  for (const el of nb.elements) {
    const imported = el.propertyName?.text ?? el.name.text;
    if (imported === "useT" || imported === "useAdminPageShell") {
      hasTranslator = true;
    }
    if (tracked && imported === "Select") direct.add(el.name.text);
  }
  return hasTranslator;
}

function recordLocalBinding(
  node: ts.VariableDeclaration,
  sf: ts.SourceFile,
  direct: Set<string>,
  namespaces: Set<string>,
): boolean {
  const init = node.initializer;
  if (!init) return false;
  if (
    ts.isIdentifier(node.name) &&
    ts.isIdentifier(init) &&
    direct.has(init.text)
  ) {
    direct.add(node.name.text);
    return false;
  }
  if (
    ts.isObjectBindingPattern(node.name) &&
    ts.isIdentifier(init) &&
    namespaces.has(init.text)
  ) {
    for (const el of node.name.elements) {
      const prop = el.propertyName?.getText(sf) ?? el.name.getText(sf);
      if (prop === "Select") direct.add(el.name.getText(sf));
    }
    return false;
  }
  return (
    ts.isCallExpression(init) &&
    (init.expression.getText(sf) === "useT" ||
      init.expression.getText(sf) === "useAdminPageShell")
  );
}

function collectBindings(
  filePath: string,
  sf: ts.SourceFile,
  extraSelectModules: Set<string>,
): Bindings {
  const direct = new Set<string>();
  const namespaces = new Set<string>();
  let hasTranslator = false;

  const isTracked = (spec: string) =>
    isStrutSelectSpecifier(filePath, spec) ||
    extraSelectModules.has(normalizeSpecifier(filePath, spec));

  for (const stmt of sf.statements) {
    if (
      !(
        ts.isImportDeclaration(stmt) && ts.isStringLiteral(stmt.moduleSpecifier)
      )
    ) {
      continue;
    }
    const nb = stmt.importClause?.namedBindings;
    if (!nb) continue;
    const tracked = isTracked(stmt.moduleSpecifier.text);
    if (ts.isNamedImports(nb)) {
      if (recordNamedImports(nb, tracked, direct)) hasTranslator = true;
    } else if (ts.isNamespaceImport(nb) && tracked) {
      namespaces.add(nb.name.text);
    }
  }

  const scanLocal = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      recordLocalBinding(node, sf, direct, namespaces)
    ) {
      hasTranslator = true;
    }
    ts.forEachChild(node, scanLocal);
  };
  scanLocal(sf);
  return { direct, namespaces, hasTranslator };
}

function getAttr(
  attrs: ts.JsxAttributes,
  name: string,
): ts.JsxAttribute | undefined {
  let found: ts.JsxAttribute | undefined;
  for (const p of attrs.properties) {
    if (
      ts.isJsxAttribute(p) &&
      ts.isIdentifier(p.name) &&
      p.name.text === name
    ) {
      found = p;
    }
  }
  return found;
}

function countAttr(attrs: ts.JsxAttributes, name: string): number {
  let n = 0;
  for (const p of attrs.properties) {
    if (
      ts.isJsxAttribute(p) &&
      ts.isIdentifier(p.name) &&
      p.name.text === name
    ) {
      n += 1;
    }
  }
  return n;
}

function isNonEmptyStringAttr(init: ts.JsxAttributeValue | undefined): boolean {
  if (!init) return false;
  if (ts.isStringLiteral(init)) return init.text.trim().length > 0;
  if (ts.isJsxExpression(init) && init.expression) {
    if (ts.isStringLiteral(init.expression)) {
      return init.expression.text.trim().length > 0;
    }
    return (
      init.expression.kind !== ts.SyntaxKind.UndefinedKeyword &&
      init.expression.kind !== ts.SyntaxKind.NullKeyword
    );
  }
  return false;
}

function isValidI18nCall(
  init: ts.JsxAttributeValue | undefined,
  sf: ts.SourceFile,
  hasTranslator: boolean,
): boolean {
  if (!(hasTranslator && init && ts.isJsxExpression(init) && init.expression)) {
    return false;
  }
  const expr = init.expression;
  if (!ts.isCallExpression(expr) || expr.expression.getText(sf) !== "t") {
    return false;
  }
  const first = expr.arguments[0];
  if (!(first && ts.isStringLiteral(first))) return false;
  const key = first.text.trim();
  if (!key) return false;
  const en = EN_KEYS.get(key);
  const id = ID_KEYS.get(key);
  return Boolean(en?.trim() && id?.trim());
}

function hasTrailingSpread(attrs: ts.JsxAttributes): boolean {
  let seenName = false;
  for (const prop of attrs.properties) {
    if (
      ts.isJsxAttribute(prop) &&
      ts.isIdentifier(prop.name) &&
      (prop.name.text === "aria-label" ||
        prop.name.text === "aria-labelledby" ||
        prop.name.text === "id")
    ) {
      seenName = true;
    } else if (ts.isJsxSpreadAttribute(prop) && seenName) {
      return true;
    }
  }
  return false;
}

function isLabelElement(child: ts.JsxChild, sf: ts.SourceFile): boolean {
  return (
    ts.isJsxElement(child) &&
    LABEL_TAGS.has(child.openingElement.tagName.getText(sf))
  );
}

function hasVisibleLabelContext(node: ts.Node, sf: ts.SourceFile): boolean {
  const parent = node.parent;
  if (!(parent && ts.isJsxElement(parent))) return false;
  if (FIELD_CONTAINERS.has(parent.openingElement.tagName.getText(sf))) {
    return true;
  }
  const idx = parent.children.indexOf(node as ts.JsxChild);
  return parent.children
    .slice(0, idx)
    .some((child) => isLabelElement(child, sf));
}

function isTrackedTag(tagName: ts.JsxTagNameExpression, b: Bindings): boolean {
  if (ts.isIdentifier(tagName)) return b.direct.has(tagName.text);
  if (
    ts.isPropertyAccessExpression(tagName) &&
    ts.isIdentifier(tagName.expression)
  ) {
    return (
      b.namespaces.has(tagName.expression.text) &&
      tagName.name.text === "Select"
    );
  }
  return false;
}

function checkJsxSelect(
  filePath: string,
  sf: ts.SourceFile,
  node: ts.Node,
  attrs: ts.JsxAttributes,
  htmlForExprs: Set<string>,
  definedIds: Set<string>,
  hasTranslator: boolean,
): string[] {
  const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
  const loc = `${filePath}:${line + 1}`;
  const ariaLabel = getAttr(attrs, "aria-label");
  const ariaLabelledBy = getAttr(attrs, "aria-labelledby");
  const idAttr = getAttr(attrs, "id");

  const hasIdHtmlFor =
    idAttr?.initializer !== undefined &&
    isNonEmptyStringAttr(idAttr.initializer) &&
    htmlForExprs.has(idAttr.initializer.getText(sf));
  const labelledByText = ariaLabelledBy?.initializer?.getText(sf);
  const ownIdText = idAttr?.initializer?.getText(sf);
  const hasLabelledBy =
    ariaLabelledBy?.initializer !== undefined &&
    isNonEmptyStringAttr(ariaLabelledBy.initializer) &&
    labelledByText !== undefined &&
    labelledByText !== ownIdText &&
    definedIds.has(labelledByText);
  const hasValidAriaLabel =
    ariaLabel !== undefined &&
    isValidI18nCall(ariaLabel.initializer, sf, hasTranslator);

  const issues: string[] = [];
  if (
    countAttr(attrs, "aria-label") > 1 ||
    countAttr(attrs, "aria-labelledby") > 1
  ) {
    issues.push(`${loc}: duplicate naming attribute forbidden`);
  }
  if (hasTrailingSpread(attrs)) {
    issues.push(`${loc}: spread after naming attribute forbidden`);
  }
  if (ariaLabel && !hasValidAriaLabel) {
    issues.push(`${loc}: aria-label must be a valid i18n t("key") call`);
  }
  if (ariaLabelledBy && !hasLabelledBy) {
    issues.push(`${loc}: invalid or dangling aria-labelledby`);
  }
  if (hasVisibleLabelContext(node, sf) && !(hasLabelledBy || hasIdHtmlFor)) {
    issues.push(
      `${loc}: Select with visible label must use aria-labelledby or htmlFor`,
    );
  }
  if (!(hasValidAriaLabel || hasLabelledBy || hasIdHtmlFor)) {
    issues.push(`${loc}: missing allowlisted accessible name`);
  }
  return issues;
}

function recordNonEmptyAttr(
  attrs: ts.JsxAttributes,
  name: string,
  sf: ts.SourceFile,
  target: Set<string>,
) {
  const attr = getAttr(attrs, name);
  if (attr?.initializer && isNonEmptyStringAttr(attr.initializer)) {
    target.add(attr.initializer.getText(sf));
  }
}

function isCreateElementSelect(
  node: ts.Node,
  sf: ts.SourceFile,
  bindings: Bindings,
): boolean {
  if (!ts.isCallExpression(node)) return false;
  const callee = node.expression.getText(sf);
  const first = node.arguments[0]?.getText(sf);
  return (
    (callee === "createElement" || callee === "React.createElement") &&
    Boolean(first && bindings.direct.has(first))
  );
}

export function auditSelectSource(
  filePath: string,
  content: string,
  extraSelectModules: Set<string> = new Set(),
): string[] {
  const sf = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    filePath.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX,
  );
  const bindings = collectBindings(filePath, sf, extraSelectModules);
  if (bindings.direct.size === 0 && bindings.namespaces.size === 0) return [];

  const htmlForExprs = new Set<string>();
  const definedIds = new Set<string>();
  const selects: { node: ts.Node; attrs: ts.JsxAttributes }[] = [];
  const issues: string[] = [];

  const visit = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      recordNonEmptyAttr(node.attributes, "htmlFor", sf, htmlForExprs);
      recordNonEmptyAttr(node.attributes, "id", sf, definedIds);
      recordNonEmptyAttr(node.attributes, "titleId", sf, definedIds);
      if (isTrackedTag(node.tagName, bindings)) {
        const host = ts.isJsxOpeningElement(node) ? node.parent : node;
        selects.push({ node: host, attrs: node.attributes });
      }
    } else if (isCreateElementSelect(node, sf, bindings)) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      issues.push(`${filePath}:${line + 1}: createElement(Select) forbidden`);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  for (const s of selects) {
    issues.push(
      ...checkJsxSelect(
        filePath,
        sf,
        s.node,
        s.attrs,
        htmlForExprs,
        definedIds,
        bindings.hasTranslator,
      ),
    );
  }
  return issues;
}

const REEXPORT_RE =
  /export\s+(?:\*|\{[^}]*\bSelect\b[^}]*\})\s+from\s+["']([^"']+)["']/;

function reexportTarget(path: string, src: string): string | null {
  const m = REEXPORT_RE.exec(src);
  return m?.[1] ? normalizeSpecifier(path, m[1]) : null;
}

function auditVirtualModules(files: Record<string, string>): string[] {
  const selectModules = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const [path, src] of Object.entries(files)) {
      const norm = path.replace(/\.(tsx|ts|jsx|js)$/, "");
      if (selectModules.has(norm)) continue;
      const target = reexportTarget(path, src);
      if (
        target &&
        (isStrutSelectSpecifier(path, target) || selectModules.has(target))
      ) {
        selectModules.add(norm);
        changed = true;
      }
    }
  }
  return Object.entries(files).flatMap(([path, src]) =>
    auditSelectSource(path, src, selectModules),
  );
}

describe("Select strict allowlist AST guard", () => {
  test("every Strut <Select> across all workspace roots passes strict allowlist", () => {
    const files: Record<string, string> = {};
    for (const root of discoverRoots(REPO_ROOT)) {
      for (const file of walkSourceFiles(root)) {
        const rel = file.replace(`${REPO_ROOT}/`, "");
        if (rel === BASE_SELECT_PATH) continue;
        files[rel] = readFileSync(file, "utf8");
      }
    }
    expect(auditVirtualModules(files)).toEqual([]);
  }, 60_000);

  test("generated CRUD enum Select passes; mutating output to drop label fails", () => {
    const generated = fieldControl(
      { name: "status", type: "enum" },
      "item",
      "item",
    );
    const wrappedOk = `import { Select } from "@strut/ui-web";\nexport const X = () => (<>${generated}</>);`;
    expect(auditSelectSource("gen-ok.tsx", wrappedOk)).toEqual([]);

    const mutated = generated
      .replace(/<label[^>]*>.*?<\/label>/, "")
      .replace(/\s*id="[^"]*"/, "");
    const wrappedBad = `import { Select } from "@strut/ui-web";\nexport const X = () => (<>${mutated}</>);`;
    expect(auditSelectSource("gen-bad.tsx", wrappedBad).length).toBeGreaterThan(
      0,
    );
  });

  test("positive fixtures: valid alias, namespace, paired, aria-labelledby, htmlFor, FormField, i18n, unrelated", () => {
    const ok = `
      import { Select as S } from "@strut/ui-web";
      import * as UI from "@strut/ui-web";
      import { useT } from "./i18n";
      export function Demo() {
        const { t } = useT();
        return (
          <>
            <FormField htmlFor={statusId}><S id={statusId} /></FormField>
            <label htmlFor="plain">Plain</label><S id="plain" />
            <div><span id={roleId}>Role</span><UI.Select aria-labelledby={roleId} /></div>
            <div className="w-44"><S aria-label={t("navCustom.savedView")}>x</S></div>
          </>
        );
      }
    `;
    expect(auditSelectSource("ok.tsx", ok)).toEqual([]);

    const unrelated = `import { Select } from "other-lib"; export const x = <Select />;`;
    expect(auditSelectSource("unrelated.tsx", unrelated)).toEqual([]);
  });

  test("failing fixtures: every bypass rejected", () => {
    const cases: [string, string][] = [
      [
        "self-closing unnamed",
        `import { Select } from "@strut/ui-web"; export const x = <Select />;`,
      ],
      [
        "paired unnamed",
        `import { Select } from "@strut/ui-web"; export const x = <Select><span>a</span></Select>;`,
      ],
      [
        "import alias",
        `import { Select as S } from "@strut/ui-web"; export const x = <S />;`,
      ],
      [
        "namespace UI.Select",
        `import * as UI from "@strut/ui-web"; export const x = <UI.Select />;`,
      ],
      [
        "local const alias",
        `import { Select } from "@strut/ui-web"; const S = Select; export const x = <S />;`,
      ],
      [
        "namespace destructuring",
        `import * as UI from "@strut/ui-web"; const { Select: S } = UI; export const x = <S />;`,
      ],
      [
        "createElement",
        `import { Select } from "@strut/ui-web"; export const x = React.createElement(Select, {});`,
      ],
      [
        "relative dotdot path",
        `import { Select } from "../data-table/../primitives/Select.tsx"; export const x = <Select />;`,
      ],
      [
        "aria-label undefined",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={undefined} />;`,
      ],
      [
        "aria-label empty",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label="" />;`,
      ],
      [
        "aria-label empty expr",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={""} />;`,
      ],
      [
        "aria-label whitespace",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label="   " />;`,
      ],
      [
        "static literal",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label="Role" />;`,
      ],
      [
        "static expr",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={"Role"} />;`,
      ],
      [
        "ternary",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={a ? b : c} />;`,
      ],
      [
        "logical &&",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={a && b} />;`,
      ],
      [
        "nullish ??",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={a ?? b} />;`,
      ],
      [
        "logical ||",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={a || b} />;`,
      ],
      [
        "spread only",
        `import { Select } from "@strut/ui-web"; export const x = <Select {...props} />;`,
      ],
      [
        "trailing spread",
        `import { Select } from "@strut/ui-web"; import { useT } from "./i"; export const x = () => { const { t } = useT(); return <Select aria-label={t("navCustom.savedView")} {...props} />; };`,
      ],
      [
        "arbitrary badLabel",
        `import { Select } from "@strut/ui-web"; const badLabel = undefined; export const x = <Select aria-label={badLabel} />;`,
      ],
      [
        "t() empty",
        `import { Select } from "@strut/ui-web"; import { useT } from "./i"; export const x = () => { const { t } = useT(); return <Select aria-label={t()} />; };`,
      ],
      [
        "unknown i18n key",
        `import { Select } from "@strut/ui-web"; import { useT } from "./i"; export const x = () => { const { t } = useT(); return <Select aria-label={t("does.not.exist")} />; };`,
      ],
      [
        "fake t function",
        `import { Select } from "@strut/ui-web"; const t = (k: string) => k; export const x = <Select aria-label={t("navCustom.savedView")} />;`,
      ],
      [
        "empty id/htmlFor",
        `import { Select } from "@strut/ui-web"; export const x = <><label htmlFor="">a</label><Select id="" /></>;`,
      ],
      [
        "aria-labelledby undefined",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-labelledby={undefined} />;`,
      ],
      [
        "dangling aria-labelledby",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-labelledby={missingId} />;`,
      ],
      [
        "self-referencing aria-labelledby",
        `import { Select } from "@strut/ui-web"; export const x = <Select id={selfId} aria-labelledby={selfId} />;`,
      ],
    ];
    for (const [name, src] of cases) {
      expect(
        auditSelectSource(`${name}.tsx`, src).length,
        name,
      ).toBeGreaterThan(0);
    }
  });

  test("multi-file virtual fixture: renamed re-export and export * chain caught", () => {
    const issues = auditVirtualModules({
      "packages/new-pkg/barrel.ts": `export * from "@strut/ui-web";`,
      "packages/new-pkg/consumer.tsx": `import { Select } from "./barrel"; export const x = <Select />;`,
    });
    expect(issues.length).toBe(1);
    expect(issues[0]).toContain("missing allowlisted accessible name");
  });
});
