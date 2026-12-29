import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import ts from "typescript";

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === "node_modules" || entry === "dist") continue;
      out.push(...walkTsx(full));
    } else if (full.endsWith(".tsx")) {
      out.push(full);
    }
  }
  return out;
}

function getAttr(
  attrs: ts.JsxAttributes,
  name: string,
): ts.JsxAttribute | undefined {
  for (const prop of attrs.properties) {
    if (
      ts.isJsxAttribute(prop) &&
      ts.isIdentifier(prop.name) &&
      prop.name.text === name
    ) {
      return prop;
    }
  }
  return undefined;
}

function isStaticStringInitializer(
  init: ts.JsxAttributeValue | undefined,
): boolean {
  if (!init) return false;
  if (ts.isStringLiteral(init)) return true;
  if (ts.isJsxExpression(init) && init.expression) {
    return (
      ts.isStringLiteral(init.expression) ||
      ts.isNoSubstitutionTemplateLiteral(init.expression)
    );
  }
  return false;
}

const FIELD_CONTAINERS = new Set(["FormField", "SettingRow"]);
const LABEL_TAGS = new Set(["label", "span", "p"]);

function isLabelElement(child: ts.JsxChild, sf: ts.SourceFile): boolean {
  return (
    ts.isJsxElement(child) &&
    LABEL_TAGS.has(child.openingElement.tagName.getText(sf))
  );
}

function hasVisibleLabelContext(
  node: ts.JsxSelfClosingElement,
  sf: ts.SourceFile,
): boolean {
  const parent = node.parent;
  if (!(parent && ts.isJsxElement(parent))) return false;
  if (FIELD_CONTAINERS.has(parent.openingElement.tagName.getText(sf))) {
    return true;
  }
  const idx = parent.children.indexOf(node);
  return parent.children
    .slice(0, idx)
    .some((child) => isLabelElement(child, sf));
}

function collectJsxInfo(sf: ts.SourceFile) {
  const htmlForExprs = new Set<string>();
  const definedIds = new Set<string>();
  const selectNodes: ts.JsxSelfClosingElement[] = [];

  const recordId = (attrs: ts.JsxAttributes, name: string) => {
    const attr = getAttr(attrs, name);
    if (attr?.initializer) definedIds.add(attr.initializer.getText(sf));
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const htmlFor = getAttr(node.attributes, "htmlFor");
      if (htmlFor?.initializer) {
        htmlForExprs.add(htmlFor.initializer.getText(sf));
      }
      recordId(node.attributes, "id");
      recordId(node.attributes, "titleId");
      if (
        node.tagName.getText(sf) === "Select" &&
        ts.isJsxSelfClosingElement(node)
      ) {
        selectNodes.push(node);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return { htmlForExprs, definedIds, selectNodes };
}

function checkSelectNode(
  filePath: string,
  sf: ts.SourceFile,
  node: ts.JsxSelfClosingElement,
  htmlForExprs: Set<string>,
  definedIds: Set<string>,
): string[] {
  const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
  const loc = `${filePath}:${line + 1}`;
  const ariaLabel = getAttr(node.attributes, "aria-label");
  const ariaLabelledBy = getAttr(node.attributes, "aria-labelledby");
  const idAttr = getAttr(node.attributes, "id");
  const hasHtmlForMatch =
    idAttr?.initializer !== undefined &&
    htmlForExprs.has(idAttr.initializer.getText(sf));
  const hasLabelledBy = ariaLabelledBy?.initializer !== undefined;
  const labelledByDefined =
    hasLabelledBy && definedIds.has(ariaLabelledBy.initializer.getText(sf));

  const issues: string[] = [];
  if (ariaLabel && isStaticStringInitializer(ariaLabel.initializer)) {
    issues.push(`${loc}: static aria-label forbidden`);
  }
  if (hasLabelledBy && !labelledByDefined) {
    issues.push(`${loc}: aria-labelledby target id not defined in file`);
  }
  if (
    hasVisibleLabelContext(node, sf) &&
    !(labelledByDefined || hasHtmlForMatch)
  ) {
    issues.push(
      `${loc}: Select with visible label must use aria-labelledby or htmlFor`,
    );
  }
  if (!(ariaLabel || ariaLabelledBy || hasHtmlForMatch)) {
    issues.push(`${loc}: missing accessible name`);
  }
  return issues;
}

function auditSelectSource(filePath: string, content: string): string[] {
  const sf = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const { htmlForExprs, definedIds, selectNodes } = collectJsxInfo(sf);
  return selectNodes.flatMap((node) =>
    checkSelectNode(filePath, sf, node, htmlForExprs, definedIds),
  );
}

describe("Select accessible name & label-in-name AST guard", () => {
  const repoRoot = resolve(import.meta.dir, "../../../..");
  const dirs = [
    resolve(repoRoot, "apps/web/src"),
    resolve(repoRoot, "packages/admin-ui/src"),
  ];

  test("every <Select> in apps/web and packages/admin-ui has a valid accessible name and no static aria-label", () => {
    const issues: string[] = [];
    for (const dir of dirs) {
      for (const file of walkTsx(dir)) {
        const rel = file.replace(`${repoRoot}/`, "");
        issues.push(...auditSelectSource(rel, readFileSync(file, "utf8")));
      }
    }
    expect(issues).toEqual([]);
  });

  test("fixture: accepts aria-labelledby, htmlFor-linked id, and i18n aria-label without visible label", () => {
    const ok = `
      <FormField htmlFor={statusId}><Select id={statusId} /></FormField>
      <div><span id={roleLabelId}>Role</span><Select aria-labelledby={roleLabelId} /></div>
      <SettingRow titleId={rowTitleId} title="Role"><Select aria-labelledby={rowTitleId} /></SettingRow>
      <div className="w-44"><Select aria-label={t("navCustom.savedView")} /></div>
    `;
    expect(auditSelectSource("fixture-ok.tsx", ok)).toEqual([]);
  });

  test("fixture: rejects missing name, static aria-label, dangling aria-labelledby, and aria-label with visible label", () => {
    const bad = `
      <Select value="a" />
      <Select aria-label="Static" />
      <Select aria-label={"Wrapped"} />
      <Select aria-label={\`Template\`} />
      <Select aria-labelledby={missingId} />
      <div><span>Role</span><Select aria-label={t("some.role")} /></div>
      <FormField label="Role"><Select aria-label={t("some.role")} /></FormField>
      <SettingRow title="Role"><Select aria-label={t("some.role")} /></SettingRow>
    `;
    const issues = auditSelectSource("fixture-bad.tsx", bad);
    expect(issues.length).toBe(8);
    expect(issues[0]).toContain("missing accessible name");
    expect(issues[1]).toContain("static aria-label forbidden");
    expect(issues[2]).toContain("static aria-label forbidden");
    expect(issues[3]).toContain("static aria-label forbidden");
    expect(issues[4]).toContain("aria-labelledby target id not defined");
    expect(issues[5]).toContain(
      "Select with visible label must use aria-labelledby or htmlFor",
    );
    expect(issues[6]).toContain(
      "Select with visible label must use aria-labelledby or htmlFor",
    );
    expect(issues[7]).toContain(
      "Select with visible label must use aria-labelledby or htmlFor",
    );
  });
});
