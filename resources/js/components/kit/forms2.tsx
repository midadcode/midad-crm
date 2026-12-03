import { AnimatePresence, motion } from 'motion/react';
import { Check, Columns3, Download, Eye, EyeOff, Minus, Plus } from 'lucide-react';
import { useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Button, cx } from '@/components/ui';
import type { Column } from '@/components/DataTable';
import { useI18n } from '@/lib/i18n';
import { Calendar } from './extras';

import { fieldShell as box, toLatinDigits, useDismiss } from './shared';

/* ---------- NumberStepper ---------- */

export function NumberStepper({ id, value, onChange, min = 0, max = 999, step = 1, label }: { id?: string; value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; label: string }) {
    const { number } = useI18n();
    const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
    const btn = 'focus-ring grid h-full w-10 place-items-center text-muted transition-colors hover:bg-ink/[0.06] hover:text-ink active:scale-90 disabled:opacity-30';
    return (
        <div role="group" aria-label={label} className={cx(box, 'inline-flex h-10 items-stretch overflow-hidden')} dir="ltr">
            <button type="button" aria-label="decrease" disabled={value <= min} onClick={() => set(value - step)} className={btn}>
                <Minus size={15} />
            </button>
            <input
                id={id}
                aria-label={label}
                inputMode="numeric"
                value={number(value)}
                onChange={(e) => {
                    const n = Number(toLatinDigits(e.target.value).replace(/[^\d.-]/g, ''));
                    if (!Number.isNaN(n)) set(n);
                }}
                className="w-14 bg-transparent text-center tabular-nums outline-none"
            />
            <button type="button" aria-label="increase" disabled={value >= max} onClick={() => set(value + step)} className={btn}>
                <Plus size={15} />
            </button>
        </div>
    );
}

/* ---------- Slider ---------- */

export function Slider({ value, onChange, min = 0, max = 100, step = 1, label, format }: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; label: string; format?: (n: number) => string }) {
    const { number } = useI18n();
    const pct = ((value - min) / (max - min)) * 100;
    return (
        <div className="flex items-center gap-3">
            <div className="relative flex h-6 flex-1 items-center">
                <div className="absolute inset-x-0 h-1.5 rounded-full bg-ink/[0.1]" />
                <motion.div className="absolute start-0 h-1.5 rounded-full bg-ink" animate={{ width: `${pct}%` }} transition={{ duration: 0.08 }} />
                <input
                    type="range"
                    aria-label={label}
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={(e) => onChange(Number(e.target.value))}
                    className="absolute inset-0 h-6 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none [&::-moz-range-thumb]:size-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-ink [&::-moz-range-thumb]:bg-paper [&::-webkit-slider-thumb]:size-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-ink [&::-webkit-slider-thumb]:bg-paper [&::-webkit-slider-thumb]:shadow [&::-webkit-slider-thumb]:transition-transform active:[&::-webkit-slider-thumb]:scale-110 focus-visible:[&::-webkit-slider-thumb]:ring-4 focus-visible:[&::-webkit-slider-thumb]:ring-pencil/50"
                />
            </div>
            <span className="w-12 text-end text-sm tabular-nums text-muted">{format ? format(value) : number(value)}</span>
        </div>
    );
}

/* ---------- OtpInput ---------- */

export function OtpInput({ value, onChange, length = 6, label }: { value: string; onChange: (v: string) => void; length?: number; label: string }) {
    const refs = useRef<(HTMLInputElement | null)[]>([]);
    const digits = value.padEnd(length).slice(0, length).split('');
    const set = (i: number, d: string) => {
        const next = digits.map((x, j) => (j === i ? d : x)).join('').trimEnd();
        onChange(next);
    };
    const key = (i: number, e: KeyboardEvent) => {
        if (e.key === 'Backspace' && !digits[i].trim() && i > 0) refs.current[i - 1]?.focus();
        if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
        if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus();
    };
    const paste = (e: ClipboardEvent) => {
        const t = toLatinDigits(e.clipboardData.getData('text')).replace(/\D/g, '').slice(0, length);
        if (!t) return;
        e.preventDefault();
        onChange(t);
        refs.current[Math.min(t.length, length - 1)]?.focus();
    };
    return (
        <div role="group" aria-label={label} className="flex gap-2" dir="ltr" onPaste={paste}>
            {digits.map((d, i) => (
                <input
                    key={i}
                    ref={(el) => {
                        refs.current[i] = el;
                    }}
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    maxLength={1}
                    aria-label={`${i + 1}`}
                    value={d.trim()}
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => key(i, e)}
                    onChange={(e) => {
                        const c = toLatinDigits(e.target.value).replace(/\D/g, '').slice(-1);
                        set(i, c || ' ');
                        if (c && i < length - 1) refs.current[i + 1]?.focus();
                    }}
                    className={cx(box, 'h-12 w-10 text-center text-lg font-semibold tabular-nums outline-none focus:border-ink focus:ring-2 focus:ring-pencil/60 sm:w-11', d.trim() && 'border-ink')}
                />
            ))}
        </div>
    );
}

/* ---------- PasswordInput with strength ---------- */

export function passwordScore(p: string): number {
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
    return s;
}

export function PasswordInput({ id, value, onChange, label, levels, placeholder }: { id?: string; value: string; onChange: (v: string) => void; label: string; levels: [string, string, string, string, string]; placeholder?: string }) {
    const [show, setShow] = useState(false);
    const score = passwordScore(value);
    const tones = ['bg-clay', 'bg-clay', 'bg-pencil', 'bg-moss', 'bg-moss'];
    return (
        <div>
            <div className={cx(box, 'flex h-10 items-center')}>
                <input id={id} aria-label={label} type={show ? 'text' : 'password'} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} dir="ltr" className="h-full min-w-0 flex-1 bg-transparent px-3 text-start outline-none" autoComplete="new-password" />
                <button type="button" aria-label={show ? 'hide' : 'show'} aria-pressed={show} onClick={() => setShow(!show)} className="focus-ring me-1 grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-ink/[0.06] hover:text-ink">
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
            </div>
            <div className="mt-2 flex items-center gap-2" aria-live="polite">
                <div className="flex flex-1 gap-1">
                    {[1, 2, 3, 4].map((n) => (
                        <span key={n} className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/[0.08]">
                            <motion.span className={cx('block h-full origin-left rounded-full rtl:origin-right', tones[score])} initial={false} animate={{ scaleX: value && score >= n ? 1 : 0 }} transition={{ duration: 0.25 }} />
                        </span>
                    ))}
                </div>
                <span className="w-16 text-xs text-muted">{value ? levels[score] : ''}</span>
            </div>
        </div>
    );
}

/* ---------- PhoneInput ---------- */

const countries = [
    { c: '20', n: { en: 'Egypt', ar: 'مصر' } },
    { c: '966', n: { en: 'Saudi Arabia', ar: 'السعودية' } },
    { c: '971', n: { en: 'UAE', ar: 'الإمارات' } },
    { c: '965', n: { en: 'Kuwait', ar: 'الكويت' } },
    { c: '962', n: { en: 'Jordan', ar: 'الأردن' } },
    { c: '44', n: { en: 'United Kingdom', ar: 'بريطانيا' } },
    { c: '1', n: { en: 'United States', ar: 'أمريكا' } },
];

/** Value is E.164-like text such as +201001234567. */
export function PhoneInput({ id, value, onChange, label, placeholder }: { id?: string; value: string; onChange: (v: string) => void; label: string; placeholder?: string }) {
    const { lang } = useI18n();
    const match = countries.find((k) => value.startsWith('+' + k.c)) ?? countries[0];
    const local = value.startsWith('+' + match.c) ? value.slice(match.c.length + 1) : value.replace(/^\+/, '');
    const digits = (v: string) => toLatinDigits(v).replace(/\D/g, '').replace(/^0+/, '');
    return (
        <div className={cx(box, 'flex h-10 items-center')} dir="ltr">
            <select aria-label="country" value={match.c} onChange={(e) => onChange(`+${e.target.value}${local}`)} className="focus-ring h-full max-w-[8.5rem] cursor-pointer rounded-s-lg bg-ink/[0.04] ps-2.5 pe-1 text-sm outline-none">
                {countries.map((k) => (
                    <option key={k.c} value={k.c}>
                        +{k.c} {k.n[lang]}
                    </option>
                ))}
            </select>
            <input id={id} aria-label={label} inputMode="tel" autoComplete="tel-national" placeholder={placeholder} value={local} onChange={(e) => onChange(`+${match.c}${digits(e.target.value)}`)} className="h-full w-0 min-w-0 flex-1 bg-transparent px-3 tabular-nums outline-none" />
        </div>
    );
}

/* ---------- DateRangePicker ---------- */

export type DateRange = { from: Date | null; to: Date | null };

export function DateRangePicker({ id, value, onChange, placeholder, label }: { id?: string; value: DateRange; onChange: (r: DateRange) => void; placeholder: string; label: string }) {
    const { lang } = useI18n();
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    useDismiss(root, open, () => setOpen(false));
    const fmt = (d: Date) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(d);
    const text = value.from ? `${fmt(value.from)}${value.to ? ` - ${fmt(value.to)}` : ''}` : placeholder;
    const pick = (d: Date) => {
        if (!value.from || value.to) onChange({ from: d, to: null });
        else if (d < value.from) onChange({ from: d, to: value.from });
        else {
            onChange({ from: value.from, to: d });
            setOpen(false);
        }
    };
    return (
        <div ref={root} className="relative">
            <button id={id} type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)} className={cx('focus-ring flex h-10 w-full items-center rounded-lg border border-line bg-card px-3 text-start text-sm hover:border-line-strong', !value.from && 'text-faint')}>
                {text}
            </button>
            <AnimatePresence>
                {open && (
                    <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="absolute start-0 top-full z-50 mt-2 rounded-2xl border border-line bg-card p-3 shadow-xl">
                        <Calendar value={value.to ?? value.from} onChange={pick} />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ---------- Table tools: column visibility and CSV export ---------- */

export function ColumnsMenu<T>({ columns, hidden, onChange, label }: { columns: Column<T>[]; hidden: number[]; onChange: (h: number[]) => void; label: string }) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    useDismiss(root, open, () => setOpen(false));
    return (
        <div ref={root} className="relative">
            <Button variant="soft" aria-expanded={open} onClick={() => setOpen(!open)}>
                <Columns3 size={16} />
                {label}
            </Button>
            <AnimatePresence>
                {open && (
                    <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.12 }} className="absolute end-0 top-full z-40 mt-1.5 min-w-48 rounded-xl border border-line-strong bg-card p-1 shadow-xl">
                        {columns.map((c, i) =>
                            c.header ? (
                                <li key={i}>
                                    <button
                                        type="button"
                                        onClick={() => onChange(hidden.includes(i) ? hidden.filter((h) => h !== i) : [...hidden, i])}
                                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm hover:bg-ink/[0.06]"
                                    >
                                        <span className={cx('grid size-4 place-items-center rounded border', hidden.includes(i) ? 'border-line-strong' : 'border-ink bg-ink text-paper')}>{!hidden.includes(i) && <Check size={11} />}</span>
                                        {c.header}
                                    </button>
                                </li>
                            ) : null,
                        )}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}

/** Hides columns by index; columns with no header (row actions) always stay. */
export function useVisibleColumns<T>(columns: Column<T>[]) {
    const [hidden, setHidden] = useState<number[]>([]);
    const visible = useMemo(() => columns.filter((c, i) => !hidden.includes(i) || !c.header), [columns, hidden]);
    return { hidden, setHidden, visible };
}

const safeCell = (v: string | number | null) => {
    let s = v === null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stops spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
};

/** Downloads rows as CSV. Starts with a BOM so Excel reads Arabic correctly. */
export function downloadCsv<T>(filename: string, columns: Column<T>[], rows: T[]) {
    const cols = columns.filter((c) => c.header && c.exportValue);
    const lines = [cols.map((c) => safeCell(c.header)).join(','), ...rows.map((r) => cols.map((c) => safeCell(c.exportValue!(r))).join(','))];
    const url = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    a.click();
    URL.revokeObjectURL(url);
}

export function ExportButton<T>({ label, filename, columns, rows }: { label: string; filename: string; columns: Column<T>[]; rows: T[] }) {
    return (
        <Button variant="soft" onClick={() => downloadCsv(filename, columns, rows)}>
            <Download size={16} />
            {label}
        </Button>
    );
}
