// Fails when the front end starts to rot: leftover debugging, hardcoded colours, exports nothing imports,
// and light-theme text tokens on surfaces that stay dark. Run with `npm run hygiene`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = 'resources/js';
const files = [];
const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(path);
    }
};
walk(root);

const text = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]));
const problems = [];

// Colours that are data, not styling: the swatches people pick for tags and stages.
const colourData = new Set(['resources/js/components/kit/extras.tsx']);

for (const [file, source] of text) {
    source.split('\n').forEach((line, i) => {
        const at = `${file}:${i + 1}`;
        if (/\bconsole\.(log|debug)\(|\bdebugger\b/.test(line)) problems.push(`${at} leftover debugging`);
        if (/^\s*\/\/\s*(const|let|import|return|if|<)\b/.test(line)) problems.push(`${at} commented-out code`);
        if (!colourData.has(file) && !file.endsWith('i18n.tsx') && /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z])/.test(line)) problems.push(`${at} hardcoded colour, use a token`);
        if (/bg-(night|graphite)\b[^"'`]*\btext-(faint|paper)\b|\btext-(faint|paper)\b[^"'`]*\bbg-(night|graphite)\b/.test(line)) problems.push(`${at} text-faint/text-paper on an always-dark surface, use text-cream or text-night-faint`);
    });
}

const names = new Set();
for (const source of text.values()) for (const m of source.matchAll(/^export (?:function|const|class|type|interface) ([A-Za-z0-9_]+)/gm)) names.add(m[1]);
for (const name of names) {
    const uses = [...text.values()].reduce((n, s) => n + (s.match(new RegExp(`\\b${name}\\b`, 'g'))?.length ?? 0), 0);
    if (uses <= 1) problems.push(`unused export ${name}`);
}

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log(`${files.length} files clean`);
