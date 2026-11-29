/**
 * Type-checks the `usage` snippet of every component against the package source, so an example in the generated specs
 * cannot use a prop or an import that no longer exists.
 *
 * A snippet is a fragment: it names app code it does not show (`open`, `save`). Those free names are
 * declared as `any`, but a name the package exports (`Button`, `PlusIcon`) never is: it has to be imported, so a
 * snippet that uses one without its import fails. "Cannot find module" is ignored for anything outside the package; every other diagnostic fails.
 * The snippets are checked in one TypeScript program as virtual `.tsx` files (nothing is written to disk), with the
 * package specifiers (`@lufia/design-system/...`) mapped onto `src/`.
 */
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";
import { PACKAGE_NAME, ROOT } from "./build-manifest.mjs";

/** The `exports` of package.json, as paths into `src/`. */
const PATHS = {
  [PACKAGE_NAME]: ["src/index.ts"],
  [`${PACKAGE_NAME}/components/*`]: ["src/components/*"],
  [`${PACKAGE_NAME}/motion`]: ["src/motion/index.ts"],
  [`${PACKAGE_NAME}/tokens`]: ["src/tokens/index.ts"],
  [`${PACKAGE_NAME}/icons`]: ["src/icons.ts"],
  [`${PACKAGE_NAME}/app-shell-state`]: ["src/components/AppShell/shellState.ts"],
};

/** Browser globals a snippet may use as such; every other free name is the app's. */
const BROWSER_GLOBALS = new Set([
  "window",
  "document",
  "navigator",
  "localStorage",
  "sessionStorage",
  "matchMedia",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "getComputedStyle",
  "fetch",
  "setTimeout",
  "clearTimeout",
  "console",
  "undefined",
]);

const React = createRequire(import.meta.url)("react");

const isGlobal = (name) => BROWSER_GLOBALS.has(name) || name in globalThis;

/** Names a snippet declares itself (anywhere: scope is not tracked, which only makes the check more lenient). */
function declaredNames(source) {
  const names = new Set();
  const visit = (node) => {
    if (
      (ts.isVariableDeclaration(node) ||
        ts.isParameter(node) ||
        ts.isBindingElement(node) ||
        ts.isFunctionDeclaration(node) ||
        ts.isClassDeclaration(node) ||
        ts.isTypeAliasDeclaration(node) ||
        ts.isInterfaceDeclaration(node) ||
        ts.isImportSpecifier(node) ||
        ts.isImportClause(node) ||
        ts.isNamespaceImport(node)) &&
      node.name &&
      ts.isIdentifier(node.name)
    )
      names.add(node.name.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return names;
}

/** The identifiers a snippet reads that it does not declare: `values` (expressions, JSX tags) and `types`. */
function freeNames(source) {
  const declared = declaredNames(source);
  const values = new Set();
  const types = new Set();
  const visit = (node) => {
    if (ts.isIdentifier(node)) {
      const parent = node.parent;
      const skip =
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isQualifiedName(parent) && parent.right === node) ||
        (ts.isPropertyAssignment(parent) && parent.name === node) ||
        (ts.isPropertySignature(parent) && parent.name === node) ||
        (ts.isMethodDeclaration(parent) && parent.name === node) ||
        ts.isJsxAttribute(parent) ||
        (ts.isImportSpecifier(parent) && parent.propertyName === node) ||
        (ts.isBindingElement(parent) && parent.propertyName === node);
      const isTag =
        (ts.isJsxOpeningElement(parent) ||
          ts.isJsxSelfClosingElement(parent) ||
          ts.isJsxClosingElement(parent)) &&
        parent.tagName === node;
      if (!skip && !declared.has(node.text) && !(isTag && /^[a-z]/.test(node.text))) {
        if (ts.isTypeReferenceNode(parent)) types.add(node.text);
        else if (!ts.isTypeNode(parent) && !isGlobal(node.text)) values.add(node.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { values, types };
}

/** The checkable text of a snippet: imports first, then a declaration of every name the snippet leaves to the app. */
function prepare(code, { fragment, packageNames }) {
  const parsed = ts.createSourceFile("snippet.tsx", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imports = parsed.statements.filter(ts.isImportDeclaration).map((node) => node.getText());
  const body = parsed.statements
    .filter((node) => !ts.isImportDeclaration(node))
    .map((node) => node.getFullText())
    .join("\n");
  // A name the package exports is never shimmed: using it without importing it is a mistake in the example.
  const free = freeNames(parsed);
  const values = new Set([...free.values].filter((name) => !packageNames.has(name)));
  const types = new Set([...free.types].filter((name) => !packageNames.has(name)));
  // React hooks a snippet uses without importing them come from React, so their generics are checked.
  const reactNames = [...values].filter((name) => /^use[A-Z]/.test(name) && name in React);
  const shims = [
    ...(reactNames.length ? [`import { ${reactNames.join(", ")} } from "react";`] : []),
    ...[...values].filter((name) => !reactNames.includes(name)).map((name) => `declare const ${name}: any;`),
    ...[...types].map((name) => `type ${name} = any;`),
  ];
  // Sibling JSX elements at the top level are not one expression; a fragment makes the snippet parse.
  return [...imports, ...shims, fragment ? `<>${body.replace(/;\s*$/, "")}</>;` : body, "export {};"].join(
    "\n",
  );
}

const hasSyntaxError = (program, file) => program.getSyntacticDiagnostics(file).length > 0;

/**
 * Checks every `docs.usage` snippet of `manifest`. Returns `{ problems, checked, skipped }`: `problems` are
 * human-readable lines, `skipped` the names of the components without a snippet.
 */
export function checkUsageSnippets(manifest) {
  const config = ts.parseJsonConfigFileContent(
    ts.readConfigFile(path.join(ROOT, "tsconfig.json"), ts.sys.readFile).config,
    ts.sys,
    ROOT,
  );
  const options = {
    ...config.options,
    noEmit: true,
    types: [],
    noImplicitAny: false,
    baseUrl: ROOT,
    paths: PATHS,
  };
  const packageNames = new Set(
    manifest.components.flatMap((component) => (component.exports ?? []).map((e) => e.name)),
  );
  const withSnippet = manifest.components.filter((component) => component.docs?.usage);
  const skipped = manifest.components.filter((component) => !component.docs?.usage).map((c) => c.name);
  const virtual = new Map();
  const fileOf = (name) => path.join(ROOT, ".usage-snippets", `${name}.tsx`);
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = (file) => virtual.has(file) || fileExists(file);
  host.readFile = (file) => virtual.get(file) ?? readFile(file);
  host.getSourceFile = (file, ...rest) =>
    virtual.has(file)
      ? ts.createSourceFile(file, virtual.get(file), rest[0], true, ts.ScriptKind.TSX)
      : getSourceFile(file, ...rest);

  // First as written; one that does not parse (sibling JSX roots) is tried again inside a fragment.
  for (const component of withSnippet)
    virtual.set(
      fileOf(component.name),
      prepare(component.docs.usage.code, { fragment: false, packageNames }),
    );
  let program = ts.createProgram([...virtual.keys()], options, host);
  const retry = withSnippet.filter((component) =>
    hasSyntaxError(program, program.getSourceFile(fileOf(component.name))),
  );
  if (retry.length > 0) {
    for (const component of retry)
      virtual.set(
        fileOf(component.name),
        prepare(component.docs.usage.code, { fragment: true, packageNames }),
      );
    program = ts.createProgram([...virtual.keys()], options, host);
  }

  const problems = [];
  for (const component of withSnippet) {
    const file = program.getSourceFile(fileOf(component.name));
    for (const diagnostic of [
      ...program.getSyntacticDiagnostics(file),
      ...program.getSemanticDiagnostics(file),
    ]) {
      const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, " ");
      // The app's own modules (a router link, a data hook) are not installed here.
      if (diagnostic.code === 2307 && !message.includes(PACKAGE_NAME)) continue;
      // A generic that infers from a name the snippet leaves to the app (shimmed as any) can come out as unknown.
      if (diagnostic.code === 18046) continue;
      const { line } = file.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
      problems.push(
        `${component.name} usage snippet (line ${line + 1}): TS${diagnostic.code} ${message.slice(0, 200)}`,
      );
    }
  }
  return { problems, checked: withSnippet.length, skipped };
}
