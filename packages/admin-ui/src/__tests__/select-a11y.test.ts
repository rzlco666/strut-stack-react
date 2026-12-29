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
      if (entry === "node_modules" || entry === "dist" || entry === "__tests__")
        continue;
      out.push(...walkTsx(full));
    } else if (
      full.endsWith(".tsx") &&
      !full.endsWith("primitives/Select.tsx")
    ) {
      out.push(full);
    }
  }
  return out;
}

const FIELD_CONTAINERS = new Set(["FormField", "SettingRow"]);
const LABEL_TAGS = new Set(["label", "span", "p"]);

function isStrutSelectModule(spec: string): boolean {
  return (
    spec === "@strut/ui-web" ||
    spec.startsWith("@strut/ui-web/") ||
    spec.endsWith("/primitives/Select") ||
    spec === "./Select"
  );
}

function recordImportBinding(
  stmt: ts.ImportDeclaration,
  directNames: Set<string>,
  namespaceNames: Set<string>,
) {
  if (
    !(
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      isStrutSelectModule(stmt.moduleSpecifier.text)
    )
  ) {
    return;
  }
  const nb = stmt.importClause?.namedBindings;
  if (!nb) return;
  if (ts.isNamespaceImport(nb)) {
    namespaceNames.add(nb.name.text);
    return;
  }
  for (const el of nb.elements) {
    if ((el.propertyName?.text ?? el.name.text) === "Select") {
      directNames.add(el.name.text);
    }
  }
}

function collectSelectBindings(sf: ts.SourceFile) {
  const directNames = new Set<string>();
  const namespaceNames = new Set<string>();
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) {
      recordImportBinding(stmt, directNames, namespaceNames);
    }
  }
  return { directNames, namespaceNames };
}

function isSelectTag(
  tagName: ts.JsxTagNameExpression,
  directNames: Set<string>,
  namespaceNames: Set<string>,
): boolean {
  if (ts.isIdentifier(tagName)) return directNames.has(tagName.text);
  if (
    ts.isPropertyAccessExpression(tagName) &&
    ts.isIdentifier(tagName.expression)
  ) {
    return (
      namespaceNames.has(tagName.expression.text) &&
      tagName.name.text === "Select"
    );
  }
  return false;
}

function getAttr(
  attrs: ts.JsxAttributes,
  name: string,
): ts.JsxAttribute | undefined {
  return attrs.properties.find(
    (p): p is ts.JsxAttribute =>
      ts.isJsxAttribute(p) && ts.isIdentifier(p.name) && p.name.text === name,
  );
}

function isAllowedAriaLabelExpr(
  init: ts.JsxAttributeValue | undefined,
): boolean {
  if (!(init && ts.isJsxExpression(init) && init.expression)) return false;
  const expr = init.expression;
  if (ts.isCallExpression(expr) && expr.expression.getText() === "t") {
    return true;
  }
  if (ts.isIdentifier(expr) && expr.text.endsWith("Label")) {
    return true;
  }
  return false;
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

function collectJsxTargets(
  sf: ts.SourceFile,
  directNames: Set<string>,
  namespaceNames: Set<string>,
) {
  const htmlForExprs = new Set<string>();
  const definedIds = new Set<string>();
  const selects: { node: ts.Node; attrs: ts.JsxAttributes }[] = [];

  const recordId = (attrs: ts.JsxAttributes, name: string) => {
    const attr = getAttr(attrs, name);
    if (attr?.initializer) definedIds.add(attr.initializer.getText(sf));
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const htmlFor = getAttr(node.attributes, "htmlFor");
      if (htmlFor?.initializer)
        htmlForExprs.add(htmlFor.initializer.getText(sf));
      recordId(node.attributes, "id");
      recordId(node.attributes, "titleId");
      if (isSelectTag(node.tagName, directNames, namespaceNames)) {
        const host = ts.isJsxOpeningElement(node) ? node.parent : node;
        selects.push({ node: host, attrs: node.attributes });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return { htmlForExprs, definedIds, selects };
}

function checkSelect(
  filePath: string,
  sf: ts.SourceFile,
  entry: { node: ts.Node; attrs: ts.JsxAttributes },
  htmlForExprs: Set<string>,
  definedIds: Set<string>,
): string[] {
  const { line } = sf.getLineAndCharacterOfPosition(entry.node.getStart(sf));
  const loc = `${filePath}:${line + 1}`;
  const ariaLabel = getAttr(entry.attrs, "aria-label");
  const ariaLabelledBy = getAttr(entry.attrs, "aria-labelledby");
  const idAttr = getAttr(entry.attrs, "id");

  const hasHtmlFor =
    idAttr?.initializer !== undefined &&
    htmlForExprs.has(idAttr.initializer.getText(sf));
  const hasLabelledBy =
    ariaLabelledBy?.initializer !== undefined &&
    ts.isJsxExpression(ariaLabelledBy.initializer) &&
    ariaLabelledBy.initializer.expression !== undefined &&
    ariaLabelledBy.initializer.expression.getText(sf) !== "undefined" &&
    definedIds.has(ariaLabelledBy.initializer.getText(sf));
  const hasValidAriaLabel =
    ariaLabel !== undefined && isAllowedAriaLabelExpr(ariaLabel.initializer);

  const issues: string[] = [];
  if (hasTrailingSpread(entry.attrs)) {
    issues.push(`${loc}: spread after accessible name attribute forbidden`);
  }
  if (ariaLabel && !hasValidAriaLabel) {
    issues.push(`${loc}: aria-label must be i18n t(...) or *Label prop`);
  }
  if (ariaLabelledBy && !hasLabelledBy) {
    issues.push(`${loc}: invalid or dangling aria-labelledby`);
  }
  if (
    hasVisibleLabelContext(entry.node, sf) &&
    !(hasLabelledBy || hasHtmlFor)
  ) {
    issues.push(
      `${loc}: Select with visible label must use aria-labelledby or htmlFor`,
    );
  }
  if (!(hasValidAriaLabel || hasLabelledBy || hasHtmlFor)) {
    issues.push(`${loc}: missing allowlisted accessible name`);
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
  const { directNames, namespaceNames } = collectSelectBindings(sf);
  if (directNames.size === 0 && namespaceNames.size === 0) return [];
  const { htmlForExprs, definedIds, selects } = collectJsxTargets(
    sf,
    directNames,
    namespaceNames,
  );
  return selects.flatMap((entry) =>
    checkSelect(filePath, sf, entry, htmlForExprs, definedIds),
  );
}

describe("Select allowlist AST guard", () => {
  const repoRoot = resolve(import.meta.dir, "../../../..");
  const dirs = [
    resolve(repoRoot, "apps/web/src"),
    resolve(repoRoot, "packages/admin-ui/src"),
    resolve(repoRoot, "packages/ui-web/src"),
  ];

  test("every Strut <Select> across apps/web, packages/admin-ui, and packages/ui-web passes allowlist", () => {
    const issues: string[] = [];
    for (const dir of dirs) {
      for (const file of walkTsx(dir)) {
        const rel = file.replace(`${repoRoot}/`, "");
        issues.push(...auditSelectSource(rel, readFileSync(file, "utf8")));
      }
    }
    expect(issues).toEqual([]);
  });

  test("fixture: passes all allowlisted forms (alias, namespace, paired, htmlFor, i18n, *Label prop)", () => {
    const ok = `
      import { Select as S } from "@strut/ui-web";
      import * as UI from "@strut/ui-web";
      export function Demo() {
        return (
          <>
            <FormField htmlFor={statusId}><S id={statusId} /></FormField>
            <div><span id={roleId}>Role</span><UI.Select aria-labelledby={roleId} /></div>
            <div className="w-44"><S aria-label={t("navCustom.savedView")} /></div>
            <div className="w-24"><S aria-label={currencyLabel}>x</S></div>
          </>
        );
      }
    `;
    expect(auditSelectSource("ok.tsx", ok)).toEqual([]);
  });

  test("fixture: ignores unrelated Select from another module", () => {
    const unrelated = `
      import { Select } from "other-lib";
      export const x = <Select />;
    `;
    expect(auditSelectSource("unrelated.tsx", unrelated)).toEqual([]);
  });

  test("fixture: fails paired, alias, namespace, undefined, empty, conditional, trailing spread, static, and visible-label override", () => {
    const cases: [string, string][] = [
      [
        "paired unnamed",
        `import { Select } from "@strut/ui-web"; export const x = <Select><span>a</span></Select>;`,
      ],
      [
        "alias unnamed",
        `import { Select as S } from "@strut/ui-web"; export const x = <S />;`,
      ],
      [
        "namespace unnamed",
        `import * as UI from "@strut/ui-web"; export const x = <UI.Select />;`,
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
        "aria-labelledby undefined",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-labelledby={undefined} />;`,
      ],
      [
        "aria-label conditional",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={a ? b : c} />;`,
      ],
      [
        "trailing spread",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label={t("a")} {...props} />;`,
      ],
      [
        "static aria-label",
        `import { Select } from "@strut/ui-web"; export const x = <Select aria-label="Role" />;`,
      ],
      [
        "FormField override",
        `import { Select } from "@strut/ui-web"; export const x = <FormField label="Role"><Select aria-label={t("a")} /></FormField>;`,
      ],
      [
        "SettingRow override",
        `import { Select } from "@strut/ui-web"; export const x = <SettingRow title="Role"><Select aria-label={t("a")} /></SettingRow>;`,
      ],
      [
        "sibling span override",
        `import { Select } from "@strut/ui-web"; export const x = <div><span>Role</span><Select aria-label={t("a")} /></div>;`,
      ],
    ];
    for (const [name, src] of cases) {
      expect(
        auditSelectSource(`${name}.tsx`, src).length,
        name,
      ).toBeGreaterThan(0);
    }
  });
});
