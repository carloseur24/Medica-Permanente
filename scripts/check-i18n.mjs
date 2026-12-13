#!/usr/bin/env node
/**
 * Global gate: user-facing copy must come from the i18n catalogue.
 *
 * Flags:
 *  - JSX text nodes with letters (hardcoded visible copy)
 *  - literal values for placeholder / title / aria-label / alt / label props
 *
 * Run with `npm run check:i18n`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { readFileSync as readJson } from 'node:fs';
import ts from 'typescript';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');
const COPY_PROPS = new Set(['placeholder', 'title', 'aria-label', 'alt', 'label']);
// Non-copy attributes that may legitimately hold literal values
const SKIP_ATTRS = new Set([
  'aria-live',
  'aria-hidden',
  'aria-modal',
  'aria-haspopup',
  'aria-expanded',
  'aria-pressed',
  'aria-current',
  'aria-invalid',
  'aria-labelledby',
  'aria-describedby',
  'aria-controls',
  'aria-selected',
  'role',
  'type',
  'name',
  'id',
  'htmlFor',
  'autoComplete',
  'inputMode',
  'accept',
  'className',
  'style',
  'key',
]);
const violations = [];
const catalogue = JSON.parse(readJson(join(ROOT, 'src', 'i18n', 'es.json'), 'utf8'));

function hasKey(path) {
  const parts = path.split('.');
  // plurals: accept key_one / key_other when the base key is asked
  const lookup = (partsList) => {
    let node = catalogue;
    for (const part of partsList) {
      if (node === null || typeof node !== 'object' || !(part in node)) return false;
      node = node[part];
    }
    return true;
  };
  if (lookup(parts)) return true;
  return lookup([...parts.slice(0, -1), `${parts[parts.length - 1]}_other`]);
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

for (const file of walk(SRC)) {
  const source = readFileSync(file, 'utf8');
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const report = (node) => {
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
    violations.push(`${relative(ROOT, file)}:${line + 1}  ${node.getText(sf).slice(0, 70)}`);
  };

  const visit = (node) => {
    if (ts.isJsxText(node)) {
      const text = node.text.replace(/\s+/g, ' ').trim();
      const isMonogram = /^[A-Z]{1,3}$/.test(text);
      if (!isMonogram && text.length > 1 && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ¿¡]/.test(text)) report(node);
    }

    if (
      ts.isCallExpression(node) &&
      node.expression.getText(sf) === 't' &&
      node.arguments.length > 0 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const key = node.arguments[0].text;
      if (!hasKey(key)) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        violations.push(`${relative(ROOT, file)}:${line + 1}  missing i18n key "${key}"`);
      }
    }

    if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
      const name = node.name.getText(sf);
      const value = node.initializer.text.trim();
      if (SKIP_ATTRS.has(name)) return;
      const isMask = /^[Xx\s\-_.·]+$/.test(value);
      if (isMask) return;
      const isCopy = COPY_PROPS.has(name) || name === 'aria-label' || name === 'aria-description';
      if (isCopy && /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2}/.test(value)) report(node);
    }

    ts.forEachChild(node, visit);
  };

  visit(sf);
}

if (violations.length > 0) {
  console.error('✖ i18n gate failed (hardcoded copy or missing/typo key):');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

console.log('✔ All user-facing copy goes through i18n');
