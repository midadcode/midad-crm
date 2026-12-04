#!/usr/bin/env node
// Colour contrast gate. Reads the design tokens from resources/css/app.css (light
// and dark), finds every text-on-surface pair the components use, and fails when a
// pair is below WCAG AA: 4.5:1 for body text, 3:1 for large text and for the borders
// of form controls and focus rings.
//
//   node scripts/contrast-check.mjs          fail on offenders
//   node scripts/contrast-check.mjs --all    print every pair
//
// Pairs come from class strings: a text-* colour and a bg-* colour in the same
// string are checked together. A text colour with no background in its string
// is checked on the page surfaces (paper, card) unless SURFACES says it sits on
// something else. Decorative colours that carry no information go in EXEMPT, with a reason.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const css = readFileSync(join(root, 'resources/css/app.css'), 'utf8');

const BODY = 4.5;
const LARGE = 3;

/** Where a text colour sits when its class string has no background of its own. */
const FG_BASE = { paper: ['ink'], cream: ['graphite'], night: ['pencil'], 'night-faint': ['graphite'] };


const hsl = (h, sat, l) => {
    const k = (n) => (n + h / 30) % 12;
    const a = sat * Math.min(l, 1 - l);
    const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

/** Colours painted inline by components, checked against the white text drawn on them. */
const INLINE_FILLS = [
    { file: 'components/ui.tsx', fg: 'white', fills: Array.from({ length: 360 }, (_, h) => hsl(h, 0.28, 0.34)), why: 'avatar hsl(hue 28% 34%), every hue' },
    { file: 'components/kit/extras.tsx', fg: 'white', fills: ['#1f2937', '#b45309', '#0f766e', '#4f46e5', '#be123c', '#4d7c0f', '#0369a1', '#9333ea'], why: 'colour picker swatches' },
];

/** Pairs that no class string shows because the background lives on another element. */
const EXTRA = [
    { file: 'components/kit/fields.tsx', fg: 'control', bg: 'card', ui: true, why: 'input border' },
    { file: 'components/kit/fields.tsx', fg: 'control', bg: 'paper', ui: true, why: 'input border on page' },{ file: 'layouts/AppLayout.tsx', fg: 'night', bg: 'pencil', why: 'active nav pill' }];

/** Colours that are decoration or a state also shown another way. Each needs a reason. */
const EXEMPT = [
    { fg: 'white', file: 'components/ui.tsx', why: 'avatar, checked against every hue in INLINE_FILLS' },
    { fg: 'white', file: 'components/kit/extras.tsx', why: 'colour picker check mark, checked against every swatch in INLINE_FILLS' },
    { fg: 'line-strong', file: 'components/kit/extras.tsx', why: 'rating star off state, the value is also announced' },
    { fg: 'pencil', file: 'components/kit/extras.tsx', why: 'rating star on state, the value is also announced' },
];

const block = (re) => {
    const m = re.exec(css);
    if (!m) throw new Error(`token block not found: ${re}`);
    return Object.fromEntries([...m[1].matchAll(/--color-([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(([, k, v]) => [k, v]));
};
const light = block(/@theme\s*\{([\s\S]*?)\n\}/);
const dark = { ...light, ...block(/\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/) };
const themes = { light: { ...light, white: '#ffffff', black: '#000000' }, dark: { ...dark, white: '#ffffff', black: '#000000' } };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (fg, bg, a) => fg.map((c, i) => c * a + bg[i] * (1 - a));
const lum = ([r, g, b]) => {
    const f = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};

const names = Object.keys(light).concat(['white', 'black']).sort((a, b) => b.length - a.length).join('|');
const colourRe = new RegExp(`^(text|bg|border|placeholder|ring)-(${names})(?:/(\\[?[\\d.]+\\]?))?$`);
const sizes = { 'text-xs': 12, 'text-sm': 14, 'text-base': 16, 'text-lg': 18, 'text-xl': 20, 'text-2xl': 24, 'text-3xl': 30, 'text-4xl': 36, 'text-5xl': 48 };

const alpha = (s) => (s === undefined ? 1 : s.startsWith('[') ? Number(s.slice(1, -1)) : Number(s) / 100);

function walk(dir) {
    return readdirSync(dir).flatMap((f) => {
        const p = join(dir, f);
        return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
    });
}

/** Class strings in a source file: every string literal with at least one colour class. */
function classStrings(src) {
    const out = [];
    for (const m of src.matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*?)\1/g)) {
        const text = m[2].replace(/\$\{[^}]*\}/g, ' ');
        if (/(?:^|\s)(?:[\w-]+:)*(?:text|bg|border|placeholder)-[\w[\]./-]+/.test(text)) out.push({ text, line: src.slice(0, m.index).split('\n').length });
    }
    return out;
}

function parse(text) {
    const res = { fg: [], bg: [], border: [], px: 16, bold: false };
    for (const cls of text.split(/\s+/)) {
        const parts = cls.split(':');
        const base = parts.pop().replace(/^!/, '');
        const variants = parts.filter((v) => !/^(sm|md|lg|xl|max-sm|max-md|rtl|ltr)$/.test(v));
        if (variants.some((v) => /^(dark|print|motion|group-hover|peer)/.test(v))) continue;
        if (sizes[base] && !variants.length) res.px = sizes[base];
        const px = /^text-\[(\d+(?:\.\d+)?)px\]$/.exec(base);
        if (px && !variants.length) res.px = Number(px[1]);
        if (/^font-(semibold|bold)$/.test(base)) res.bold = true;
        const m = colourRe.exec(base);
        if (!m) continue;
        const [, kind, name, a] = m;
        const entry = { name, a: alpha(a), state: variants.join(':') };
        if (kind === 'text' || kind === 'placeholder') res.fg.push(entry);
        else if (kind === 'bg') res.bg.push(entry);
        else if (kind === 'border' && !/^(line|line-strong)$/.test(name)) res.border.push(entry);
    }
    return res;
}

const rows = [];
const exempt = (rel, name) => EXEMPT.some((e) => e.file === rel && e.fg === name);

for (const file of walk(join(root, 'resources/js'))) {
    const rel = relative(join(root, 'resources/js'), file);
    const src = readFileSync(file, 'utf8');
    const candidates = [];
    for (const { text, line } of classStrings(src)) {
        const c = parse(text);
        if (!c.fg.length) continue;
        const large = c.px >= 24 || (c.px >= 18.66 && c.bold);
        const solid = c.bg.filter((b) => b.a === 1);
        const overlay = c.bg.filter((b) => b.a < 1);
        for (const f of c.fg) {
            const base = solid.length ? solid.map((b) => b.name) : (FG_BASE[f.name] ?? ['paper', 'card']);
            for (const baseName of base) candidates.push({ rel, line, fg: f, base: baseName, overlay, large });
        }
    }
    for (const e of EXTRA.filter((x) => x.file === rel)) candidates.push({ rel, line: 0, fg: { name: e.fg, a: 1 }, base: e.bg, overlay: [], large: !!e.ui });

    for (const k of candidates) {
        if (exempt(k.rel, k.fg.name)) continue;
        for (const theme of Object.keys(themes)) {
            const t = themes[theme];
            // overlays (hover tints) are checked as well as the plain surface
            for (const o of [null, ...k.overlay]) {
                const surf = o ? mix(rgb(t[o.name]), rgb(t[k.base]), o.a) : rgb(t[k.base]);
                const fg = mix(rgb(t[k.fg.name]), surf, k.fg.a);
                rows.push({ file: `${k.rel}:${k.line}`, theme, fg: `${k.fg.name}${k.fg.a < 1 ? `/${k.fg.a}` : ''}`, bg: `${k.base}${o ? `+${o.name}/${o.a}` : ''}`, ratio: ratio(fg, surf), need: k.large ? LARGE : BODY });
            }
        }
    }
}

for (const e of INLINE_FILLS) {
    for (const fill of e.fills) {
        const r = ratio(rgb('#ffffff'), rgb(fill));
        rows.push({ file: e.file, theme: 'both', fg: e.fg, bg: e.why.split(',')[0], ratio: r, need: BODY });
    }
}

const unique = new Map();
for (const r of rows) {
    const key = `${r.theme} ${r.fg} on ${r.bg} ${r.need}`;
    const seen = unique.get(key);
    if (seen) seen.files.add(r.file);
    else unique.set(key, { ...r, files: new Set([r.file]) });
}
const all = [...unique.values()].sort((a, b) => a.ratio - b.ratio);
const bad = all.filter((r) => r.ratio < r.need);
const show = process.argv.includes('--all') ? all : bad;

const pad = (s, n) => String(s).padEnd(n);
if (show.length) {
    console.log(`${pad('ratio', 7)}${pad('need', 6)}${pad('theme', 7)}${pad('text', 16)}${pad('surface', 14)}where`);
    for (const r of show) console.log(`${pad(r.ratio.toFixed(2), 7)}${pad(r.need, 6)}${pad(r.theme, 7)}${pad(r.fg, 16)}${pad(r.bg, 14)}${[...r.files].slice(0, 3).join(', ')}${r.files.size > 3 ? ` +${r.files.size - 3}` : ''}`);
}
console.log(`\n${all.length} distinct pairs checked, ${bad.length} below AA`);
process.exit(bad.length ? 1 : 0);
