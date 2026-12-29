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

function auditSelectSource(filePath: string, content: string): string[] {
  const sf = ts.createSourceFile(
    filePath,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const htmlForExprs = new Set<string>();
  const selectNodes: ts.JsxSelfClosingElement[] = [];

  const visit = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const tag = node.tagName.getText(sf);
      const htmlFor = getAttr(node.attributes, "htmlFor");
      if (htmlFor?.initializer) {
        htmlForExprs.add(htmlFor.initializer.getText(sf));
      }
      if (tag === "Select" && ts.isJsxSelfClosingElement(node)) {
        selectNodes.push(node);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  const issues: string[] = [];
  for (const node of selectNodes) {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    const loc = `${filePath}:${line + 1}`;
    const ariaLabel = getAttr(node.attributes, "aria-label");
    const ariaLabelledBy = getAttr(node.attributes, "aria-labelledby");
    const idAttr = getAttr(node.attributes, "id");
    const hasHtmlForMatch =
      idAttr?.initializer !== undefined &&
      htmlForExprs.has(idAttr.initializer.getText(sf));

    if (ariaLabel && isStaticStringInitializer(ariaLabel.initializer)) {
      issues.push(`${loc}: static aria-label forbidden`);
    }
    if (!(ariaLabel || ariaLabelledBy || hasHtmlForMatch)) {
      issues.push(`${loc}: missing accessible name`);
    }
  }
  return issues;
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

  test("fixture: accepts aria-labelledby, htmlFor-linked id, and i18n aria-label", () => {
    const ok = `
      <FormField htmlFor={statusId}><Select id={statusId} /></FormField>
      <Select aria-labelledby={roleLabelId} />
      <Select aria-label={t("navCustom.savedView")} />
    `;
    expect(auditSelectSource("fixture-ok.tsx", ok)).toEqual([]);
  });

  test("fixture: rejects missing name and static aria-label forms", () => {
    const bad = `
      <Select value="a" />
      <Select aria-label="Static" />
      <Select aria-label={"Wrapped"} />
      <Select aria-label={\`Template\`} />
    `;
    const issues = auditSelectSource("fixture-bad.tsx", bad);
    expect(issues.length).toBe(4);
    expect(issues[0]).toContain("missing accessible name");
    expect(issues[1]).toContain("static aria-label forbidden");
    expect(issues[2]).toContain("static aria-label forbidden");
    expect(issues[3]).toContain("static aria-label forbidden");
  });
});
