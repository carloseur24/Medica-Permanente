#!/usr/bin/env node
/**
 * Global gate: presentation values must come from the design tokens.
 * Flags arbitrary font sizes (`text-[13px]`), hex colors inside `className`
 * or inline `style` objects, and hardcoded pixel radii.
 *
 * Run with `npm run check:tokens`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');
const violations = [];

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

const RULES = [
  { name: 'arbitrary font size', regex: /text-\[\d+(\.\d+)?(px|rem)\]/g },
  { name: 'hex color in className', regex: /className="[^"]*#[0-9a-fA-F]{3,8}/g },
  { name: 'hex color in inline style', regex: /style=\{\{[^}]*#[0-9a-fA-F]{3,8}/g },
  { name: 'hardcoded border radius', regex: /rounded-\[\d+px\]/g },
];

for (const file of walk(SRC)) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n');
  for (const rule of RULES) {
    lines.forEach((line, index) => {
      rule.regex.lastIndex = 0;
      if (!rule.regex.test(line)) return;
      violations.push(`${relative(ROOT, file)}:${index + 1}  ${rule.name}`);
    });
  }
}

if (violations.length > 0) {
  console.error('✖ Design token violations (use the tokens in src/styles/index.css):');
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

console.log('✔ Presentation uses design tokens only');
