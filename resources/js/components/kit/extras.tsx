import { AnimatePresence, motion } from 'motion/react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, FileText, Star, UploadCloud, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from '@inertiajs/react';
import { Avatar, cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

const ease = [0.16, 1, 0.3, 1] as const;

/* ---------- Breadcrumbs ---------- */

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
    return (
        <nav aria-label="breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                {items.map((it, i) => {
                    const last = i === items.length - 1;
                    return (
                        <li key={i} className="flex items-center gap-1.5">
                            {it.href && !last ? (
                                <Link href={it.href} className="focus-ring rounded transition-colors hover:text-ink">
                                    {it.label}
                                </Link>
                            ) : (
                                <span aria-current={last ? 'page' : undefined} className={last ? 'font-medium text-ink' : undefined}>
                                    {it.label}
                                </span>
                            )}
                            {!last && <ChevronRight size={13} className="text-faint rtl:rotate-180" aria-hidden />}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}

/* ---------- Stepper ---------- */

export function Stepper({ steps, current, onStep }: { steps: string[]; current: number; onStep?: (i: number) => void }) {
    return (
        <ol className="flex w-full items-start">
            {steps.map((s, i) => {
                const done = i < current;
                const on = i === current;
                return (
                    <li key={i} className="relative flex flex-1 flex-col items-center gap-2 text-center">
                        {i > 0 && (
                            <span className="absolute end-1/2 top-4 h-0.5 w-full -translate-y-1/2 bg-line" aria-hidden>
                                <motion.span className="block h-full origin-[var(--o)] bg-ink" style={{ ['--o' as string]: 'left' }} initial={false} animate={{ scaleX: i <= current ? 1 : 0 }} transition={{ duration: 0.4, ease }} />
                            </span>
                        )}
                        <button
                            type="button"
                            disabled={!onStep}
                            onClick={() => onStep?.(i)}
                            aria-current={on ? 'step' : undefined}
                            className={cx(
                                'focus-ring relative z-10 grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold transition-colors duration-300',
                                done && 'border-ink bg-ink text-paper',
                                on && 'border-ink bg-card text-ink ring-4 ring-pencil/30',
                                !done && !on && 'border-line bg-card text-muted',
                            )}
                        >
                            {done ? <Check size={15} /> : i + 1}
                        </button>
                        <span className={cx('px-1 text-xs', on ? 'font-medium text-ink' : 'text-muted')}>{s}</span>
                    </li>
                );
            })}
        </ol>
    );
}

/* ---------- Rating ---------- */

export function Rating({ value, onChange, max = 5, label }: { value: number; onChange?: (n: number) => void; max?: number; label: string }) {
    const [hover, setHover] = useState(0);
    const shown = hover || value;
    return (
        <div role="radiogroup" aria-label={label} className="inline-flex gap-0.5" onMouseLeave={() => setHover(0)} dir="ltr">
            {Array.from({ length: max }).map((_, i) => {
                const n = i + 1;
                const on = n <= shown;
                return (
                    <motion.button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={n === value}
                        aria-label={`${n}`}
                        disabled={!onChange}
                        whileTap={{ scale: 0.8 }}
                        animate={{ scale: on && hover === n ? 1.18 : 1 }}
                        onMouseEnter={() => onChange && setHover(n)}
                        onClick={() => onChange?.(n === value ? 0 : n)}
                        className="focus-ring rounded p-0.5"
                    >
                        <Star size={20} className={cx('transition-colors duration-150', on ? 'fill-pencil text-pencil' : 'text-line-strong')} />
                    </motion.button>
                );
            })}
        </div>
    );
}

/* ---------- AvatarGroup ---------- */

export function AvatarGroup({ names, max = 4, size = 32 }: { names: string[]; max?: number; size?: number }) {
    const { number } = useI18n();
    const shown = names.slice(0, max);
    const extra = names.length - shown.length;
    return (
        <div className="flex items-center -space-x-2 rtl:space-x-reverse">
            {shown.map((n) => (
                <span key={n} title={n} className="rounded-full ring-2 ring-card">
                    <Avatar name={n} size={size} />
                </span>
            ))}
            {extra > 0 && (
                <span style={{ width: size, height: size }} className="grid place-items-center rounded-full bg-ink/[0.08] text-[11px] font-medium text-muted ring-2 ring-card tabular-nums">
                    +{number(extra)}
                </span>
            )}
        </div>
    );
}

/* ---------- Calendar / DatePicker / TimePicker ---------- */

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const toISODate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function Calendar({ value, onChange, min, max }: { value: Date | null; onChange: (d: Date) => void; min?: Date; max?: Date }) {
    const { lang } = useI18n();
    const loc = lang === 'ar' ? 'ar-EG' : 'en-GB';
    const [view, setView] = useState(() => new Date((value ?? new Date()).getFullYear(), (value ?? new Date()).getMonth(), 1));
    const [dir, setDir] = useState(1);
    const start = lang === 'ar' ? 6 : 1; // Saturday in Egypt, Monday in the English UI
    const days = useMemo(() => {
        const first = new Date(view.getFullYear(), view.getMonth(), 1);
        const offset = (first.getDay() - start + 7) % 7;
        return Array.from({ length: 42 }, (_, i) => new Date(view.getFullYear(), view.getMonth(), 1 - offset + i));
    }, [view, start]);
    const weekdays = days.slice(0, 7).map((d) => new Intl.DateTimeFormat(loc, { weekday: 'narrow' }).format(d));
    const title = new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric' }).format(view);
    const go = (n: number) => {
        setDir(n);
        setView(new Date(view.getFullYear(), view.getMonth() + n, 1));
    };
    const today = new Date();
    return (
        <div className="w-[17.5rem] select-none">
            <div className="mb-2 flex items-center justify-between">
                <button type="button" aria-label="previous" onClick={() => go(-1)} className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-ink/[0.06] hover:text-ink">
                    <ChevronLeft size={16} className="rtl:rotate-180" />
                </button>
                <span className="text-sm font-semibold">{title}</span>
                <button type="button" aria-label="next" onClick={() => go(1)} className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-ink/[0.06] hover:text-ink">
                    <ChevronRight size={16} className="rtl:rotate-180" />
                </button>
            </div>
            <div className="grid grid-cols-7 text-center text-[11px] text-faint">
                {weekdays.map((w, i) => (
                    <span key={i} className="py-1">{w}</span>
                ))}
            </div>
            <AnimatePresence mode="wait" initial={false}>
                <motion.div
                    key={title}
                    className="grid grid-cols-7 gap-y-0.5"
                    initial={{ opacity: 0, x: dir * 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: dir * -14 }}
                    transition={{ duration: 0.16 }}
                >
                    {days.map((d) => {
                        const out = d.getMonth() !== view.getMonth();
                        const sel = value && sameDay(d, value);
                        const off = (min && d < new Date(min.getFullYear(), min.getMonth(), min.getDate())) || (max && d > max);
                        return (
                            <button
                                key={d.toISOString()}
                                type="button"
                                disabled={!!off}
                                onClick={() => onChange(d)}
                                aria-pressed={!!sel}
                                className={cx(
                                    'focus-ring mx-auto grid h-9 w-9 place-items-center rounded-full text-[13px] tabular-nums transition-colors duration-150 disabled:opacity-30',
                                    out && !sel && 'text-faint',
                                    sel ? 'bg-ink font-semibold text-paper' : 'hover:bg-pencil/25',
                                    !sel && sameDay(d, today) && 'ring-1 ring-ink/40',
                                )}
                            >
                                {new Intl.NumberFormat(loc, { useGrouping: false }).format(d.getDate())}
                            </button>
                        );
                    })}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}

function Popover({ open, onClose, trigger, children }: { open: boolean; onClose: () => void; trigger: ReactNode; children: ReactNode }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
        const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('mousedown', down);
        document.addEventListener('keydown', key);
        return () => {
            document.removeEventListener('mousedown', down);
            document.removeEventListener('keydown', key);
        };
    }, [open, onClose]);
    return (
        <div ref={ref} className="relative">
            {trigger}
            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.16, ease }}
                        className="absolute start-0 top-full z-50 mt-2 rounded-2xl border border-line bg-card p-3 shadow-xl"
                    >
                        {children}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export function DatePicker({ value, onChange, placeholder, label, min, max }: { value: Date | null; onChange: (d: Date | null) => void; placeholder: string; label: string; min?: Date; max?: Date }) {
    const { lang } = useI18n();
    const [open, setOpen] = useState(false);
    const text = value ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'medium' }).format(value) : placeholder;
    return (
        <Popover
            open={open}
            onClose={() => setOpen(false)}
            trigger={
                <button
                    type="button"
                    aria-label={label}
                    aria-haspopup="dialog"
                    aria-expanded={open}
                    onClick={() => setOpen(!open)}
                    className={cx('focus-ring flex h-10 w-full items-center gap-2 rounded-lg border border-line bg-card px-3 text-sm transition-colors hover:border-line-strong', !value && 'text-faint')}
                >
                    <CalendarDays size={16} className="text-muted" />
                    <span className="flex-1 text-start">{text}</span>
                </button>
            }
        >
            <Calendar
                value={value}
                min={min}
                max={max}
                onChange={(d) => {
                    onChange(d);
                    setOpen(false);
                }}
            />
        </Popover>
    );
}

export function TimePicker({ value, onChange, label, step = 15 }: { value: string; onChange: (v: string) => void; label: string; step?: number }) {
    const { number } = useI18n();
    const [h, m] = (value || '09:00').split(':').map(Number);
    const sel = 'focus-ring h-10 rounded-lg border border-line bg-card px-2 text-sm tabular-nums transition-colors hover:border-line-strong';
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
        <div role="group" aria-label={label} className="inline-flex items-center gap-1.5" dir="ltr">
            <select aria-label="hour" className={sel} value={h} onChange={(e) => onChange(`${pad(+e.target.value)}:${pad(m)}`)}>
                {Array.from({ length: 24 }, (_, i) => (
                    <option key={i} value={i}>{number(i).padStart(2, '0')}</option>
                ))}
            </select>
            <span className="text-muted">:</span>
            <select aria-label="minute" className={sel} value={m} onChange={(e) => onChange(`${pad(h)}:${pad(+e.target.value)}`)}>
                {Array.from({ length: 60 / step }, (_, i) => i * step).map((i) => (
                    <option key={i} value={i}>{number(i).padStart(2, '0')}</option>
                ))}
            </select>
        </div>
    );
}

/* ---------- FileUpload ---------- */

const size = (b: number) => (b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

export function FileUpload({ files, onChange, title, hint, accept, multiple = true, maxBytes }: { files: File[]; onChange: (f: File[]) => void; title: string; hint?: string; accept?: string; multiple?: boolean; maxBytes?: number }) {
    const [drag, setDrag] = useState(false);
    const id = useId();
    const take = (list: FileList | null) => {
        if (!list) return;
        const next = [...list].filter((f) => !maxBytes || f.size <= maxBytes);
        onChange(multiple ? [...files, ...next] : next.slice(0, 1));
    };
    return (
        <div>
            <label
                htmlFor={id}
                onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    take(e.dataTransfer.files);
                }}
                className={cx(
                    'flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors duration-200 focus-within:ring-2 focus-within:ring-ink',
                    drag ? 'border-ink bg-pencil/20' : 'border-line-strong bg-card hover:bg-ink/[0.03]',
                )}
            >
                <motion.span animate={{ y: drag ? -4 : 0 }} className="grid h-11 w-11 place-items-center rounded-full bg-ink/[0.06]">
                    <UploadCloud size={20} />
                </motion.span>
                <span className="text-sm font-medium">{title}</span>
                {hint && <span className="text-xs text-muted">{hint}</span>}
                <input id={id} type="file" className="sr-only" accept={accept} multiple={multiple} onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
            </label>
            <ul className="mt-3 grid gap-2">
                <AnimatePresence initial={false}>
                    {files.map((f, i) => (
                        <motion.li
                            key={f.name + f.size + i}
                            layout
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                        >
                            <div className="flex items-center gap-3 rounded-xl border border-line bg-card px-3 py-2.5 text-sm">
                                <FileText size={18} className="shrink-0 text-muted" />
                                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                                <span className="text-xs tabular-nums text-muted" dir="ltr">{size(f.size)}</span>
                                <button type="button" aria-label="remove" onClick={() => onChange(files.filter((_, j) => j !== i))} className="focus-ring grid h-7 w-7 place-items-center rounded-lg text-muted hover:bg-clay/10 hover:text-clay">
                                    <X size={15} />
                                </button>
                            </div>
                        </motion.li>
                    ))}
                </AnimatePresence>
            </ul>
        </div>
    );
}

/* ---------- ColorPicker ---------- */

export const palette = ['#1f2937', '#b45309', '#0f766e', '#4f46e5', '#be123c', '#4d7c0f', '#0369a1', '#9333ea'];

export function ColorPicker({ value, onChange, label, colors = palette }: { value: string; onChange: (c: string) => void; label: string; colors?: string[] }) {
    return (
        <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
            {colors.map((c) => {
                const on = c.toLowerCase() === value.toLowerCase();
                return (
                    <motion.button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={c}
                        whileTap={{ scale: 0.88 }}
                        animate={{ scale: on ? 1.08 : 1 }}
                        onClick={() => onChange(c)}
                        style={{ background: c }}
                        className={cx('focus-ring grid h-8 w-8 place-items-center rounded-full text-white ring-offset-2 ring-offset-card transition-shadow', on && 'ring-2 ring-ink')}
                    >
                        {on && <Check size={14} />}
                    </motion.button>
                );
            })}
        </div>
    );
}

/* ---------- Charts ---------- */

export function BarChart({ data, height = 140, format }: { data: { label: string; value: number }[]; height?: number; format?: (n: number) => string }) {
    const max = Math.max(1, ...data.map((d) => d.value));
    return (
        <div className="flex items-end gap-2" style={{ height }} role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')}>
            {data.map((d, i) => (
                <div key={d.label} className="group flex h-full min-w-0 flex-1 flex-col justify-end gap-1.5 text-center">
                    <span className="text-[11px] tabular-nums text-muted opacity-0 transition-opacity group-hover:opacity-100">{format ? format(d.value) : d.value}</span>
                    <motion.div
                        className="rounded-t-md bg-ink group-hover:bg-pencil"
                        initial={{ height: 0 }}
                        whileInView={{ height: `${(d.value / max) * 78}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.7, delay: i * 0.05, ease }}
                    />
                    <span className="truncate text-[11px] text-muted">{d.label}</span>
                </div>
            ))}
        </div>
    );
}

export function Sparkline({ data, width = 120, height = 36, tone = 'currentColor' }: { data: number[]; width?: number; height?: number; tone?: string }) {
    if (data.length < 2) return null;
    const lo = Math.min(...data);
    const hi = Math.max(...data);
    const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6)]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    return (
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible" style={{ color: tone }} aria-hidden>
            <motion.path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease }} />
            <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3} fill="currentColor" />
        </svg>
    );
}
