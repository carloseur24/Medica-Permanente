#!/usr/bin/env node
/**
 * Global gate: every input, textarea and select must come from
 * `src/components/ui/FormControls.tsx` so voice, labels, validation and
 * styling stay under our control, and every icon must come from
 * `src/components/ui/brandIcons.tsx` so the product never borrows a stranger's
 * pictograms. Run with `npm run check:ui`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');
const ALLOWED_DIR = join(SRC, 'components', 'ui');
const RAW_CONTROL = /<(input|select|textarea)\b/g;
/*
 * Placeholders are allowed only as format examples passed to TextField while
 * its visible label stays shown; raw controls outside `components/ui` remain
 * banned, and the i18n gate still requires every placeholder string to use t().
 */
const FOREIGN_ICONS =
  /from\s+['"](lucide-react|react-icons[^'"]*|@heroicons\/[^'"]*|@mui\/icons-material|@tabler\/icons[^'"]*|phosphor-react|bootstrap-icons|feather-icons|ionicons[^'"]*)['"]/g;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(tsx|jsx|ts)$/.test(entry)) out.push(full);
  }
  return out;
}

const violations = [];

for (const file of walk(SRC)) {
  const lines = readFileSync(file, 'utf8').split('\n');

  lines.forEach((line, index) => {
    FOREIGN_ICONS.lastIndex = 0;
    if (FOREIGN_ICONS.test(line)) {
      violations.push(`${relative(ROOT, file)}:${index + 1}  foreign icon library`);
    }
  });

  if (file.startsWith(ALLOWED_DIR)) continue;
  lines.forEach((line, index) => {
    RAW_CONTROL.lastIndex = 0;
    const match = RAW_CONTROL.exec(line);
    if (!match) return;
    violations.push(`${relative(ROOT, file)}:${index + 1}  <${match[1]}>`);
  });
}

if (violations.length > 0) {
  console.error('✖ Component sourcing violations:');
  for (const violation of violations) console.error(`  ${violation}`);
  console.error(
    '\nUse TextField / SelectField / RangeField / CheckboxField / FileField for controls, and draw icons on the brand grid in src/components/ui/brandIcons.tsx.'
  );
  process.exit(1);
}

console.log('✔ Form controls and icons come from src/components/ui');
