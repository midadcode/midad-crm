import { AnimatePresence, motion } from 'motion/react';
import {
    createContext,
    useContext,
    useId,
    useState,
    type ButtonHTMLAttributes,
    type ReactNode,
} from 'react';
import { AlertTriangle, Check, CircleAlert, Info, Loader2, X } from 'lucide-react';
import { CountUp, cx } from '@/components/ui';

/* ---------- IconButton ---------- */

export function IconButton({
    label,
    tone = 'ghost',
    className,
    children,
    ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: 'ghost' | 'danger' | 'solid' }) {
    return (
        <button
            {...rest}
            aria-label={label}
            title={label}
            className={cx(
                'focus-ring inline-grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-[background-color,color,transform] duration-150 active:scale-95 disabled:pointer-events-none disabled:opacity-50',
                tone === 'ghost' && 'text-muted hover:bg-ink/[0.06] hover:text-ink',
                tone === 'danger' && 'text-clay hover:bg-clay/10',
                tone === 'solid' && 'bg-ink text-paper hover:bg-ink/85',
                className,
            )}
        >
            {children}
        </button>
    );
}

/* ---------- Spinner ---------- */

export function Spinner({ size = 16, className }: { size?: number; className?: string }) {
    return <Loader2 size={size} className={cx('animate-spin text-muted', className)} aria-hidden />;
}

/* ---------- StatusPill (dot + label) ---------- */

const dot: Record<string, string> = {
    neutral: 'bg-faint',
    slate: 'bg-slate',
    teal: 'bg-teal',
    ochre: 'bg-ochre',
    clay: 'bg-clay',
    moss: 'bg-moss',
    pencil: 'bg-pencil-deep',
};

export function StatusPill({ tone = 'neutral', children }: { tone?: keyof typeof dot; children: ReactNode }) {
    return (
        <span className="inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-medium text-ink">
            <span className={cx('h-2 w-2 rounded-full', dot[tone])} aria-hidden />
            {children}
        </span>
    );
}

/* ---------- Stat ---------- */

export function Stat({
    label,
    value,
    format,
    hint,
    delta,
    icon,
}: {
    label: string;
    value: ReactNode;
    /** Formats a numeric `value` while it counts up. */
    format?: (n: number) => string;
    hint?: string;
    delta?: { value: string; up: boolean };
    icon?: ReactNode;
}) {
    return (
        <div className="rounded-2xl border border-line bg-card p-5">
            <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] text-muted">{label}</p>
                {icon && <span className="text-faint">{icon}</span>}
            </div>
            <p className="mt-3 font-display text-[34px] leading-none tracking-tight tabular-nums whitespace-nowrap [html[lang=ar]_&]:font-sans [html[lang=ar]_&]:text-[22px] [html[lang=ar]_&]:font-semibold md:[html[lang=ar]_&]:text-[28px]">
                {typeof value === 'number' ? <CountUp value={value} format={format ?? ((n) => String(Math.round(n)))} /> : value}
            </p>
            {(hint || delta) && (
                <p className="mt-3 flex items-center gap-2 text-xs text-muted">
                    {delta && (
                        <span className={cx('font-medium tabular-nums', delta.up ? 'text-moss' : 'text-clay')} dir="ltr">
                            {delta.up ? '▲' : '▼'} {delta.value}
                        </span>
                    )}
                    {hint}
                </p>
            )}
        </div>
    );
}

/* ---------- Tabs ---------- */

export function Tabs<T extends string>({
    value,
    onChange,
    items,
    label,
}: {
    value: T;
    onChange: (v: T) => void;
    items: Array<{ value: T; label: string; count?: number }>;
    label?: string;
}) {
    const group = useId();
    return (
        <div
            role="tablist"
            aria-label={label}
            className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]"
        >
            {items.map((item) => {
                const active = item.value === value;
                return (
                    <button
                        key={item.value}
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChange(item.value)}
                        className={cx(
                            'focus-ring relative flex h-11 shrink-0 items-center gap-2 px-3 text-sm font-medium transition-colors',
                            active ? 'text-ink' : 'text-muted hover:text-ink',
                        )}
                    >
                        {item.label}
                        {item.count !== undefined && (
                            <span className="rounded-full bg-ink/[0.06] px-1.5 text-[11px] tabular-nums">{item.count}</span>
                        )}
                        {active && (
                            <motion.span
                                layoutId={`tab-${group}`}
                                className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ink"
                                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                            />
                        )}
                    </button>
                );
            })}
        </div>
    );
}

/* ---------- Tooltip (CSS, hover and focus) ---------- */

export function Tooltip({ text, children }: { text: string; children: ReactNode }) {
    return (
        <span className="group/tip relative inline-flex">
            {children}
            <span
                role="tooltip"
                className="pointer-events-none absolute start-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-paper opacity-0 transition-opacity duration-150 group-focus-within/tip:opacity-100 group-hover/tip:opacity-100 rtl:translate-x-1/2"
            >
                {text}
            </span>
        </span>
    );
}

/* ---------- Banner ---------- */

const bannerStyle = {
    info: { box: 'border-slate/25 bg-slate/[0.07]', icon: <Info size={17} className="text-slate" /> },
    success: { box: 'border-moss/25 bg-moss/[0.07]', icon: <Check size={17} className="text-moss" /> },
    warning: { box: 'border-ochre/30 bg-pencil/[0.14]', icon: <AlertTriangle size={17} className="text-ochre" /> },
    danger: { box: 'border-clay/25 bg-clay/[0.07]', icon: <CircleAlert size={17} className="text-clay" /> },
};

export function Banner({
    tone = 'info',
    title,
    children,
    action,
    onDismiss,
    dismissLabel,
}: {
    tone?: keyof typeof bannerStyle;
    title?: string;
    children?: ReactNode;
    action?: ReactNode;
    onDismiss?: () => void;
    dismissLabel?: string;
}) {
    const s = bannerStyle[tone];
    return (
        <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-xl border p-4', s.box)}>
            <span className="mt-0.5 shrink-0">{s.icon}</span>
            <div className="min-w-0 flex-1 text-sm">
                {title && <p className="font-medium text-ink">{title}</p>}
                {children && <div className={cx('text-muted', title && 'mt-1')}>{children}</div>}
                {action && <div className="mt-3">{action}</div>}
            </div>
            {onDismiss && (
                <IconButton label={dismissLabel ?? 'Dismiss'} onClick={onDismiss} className="-m-1.5 h-8 w-8">
                    <X size={16} />
                </IconButton>
            )}
        </div>
    );
}

/* ---------- EmptyState / ErrorState ---------- */

export function EmptyState({
    title,
    text,
    action,
    icon,
}: {
    title: string;
    text?: string;
    action?: ReactNode;
    icon?: ReactNode;
}) {
    return (
        <div className="grid place-items-center gap-3 px-6 py-14 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl border border-line-strong bg-card text-muted">
                {icon ?? (
                    <svg width="26" height="26" viewBox="0 0 64 64" fill="none" aria-hidden>
                        <rect x="8" y="14" width="48" height="38" rx="6" stroke="currentColor" strokeWidth="3" />
                        <path d="M8 26h48" stroke="currentColor" strokeWidth="3" />
                        <path d="M20 40h14" stroke="var(--color-pencil-deep)" strokeWidth="4" strokeLinecap="round" />
                    </svg>
                )}
            </span>
            <p className="text-[15px] font-medium text-ink">{title}</p>
            {text && <p className="max-w-sm text-sm text-muted">{text}</p>}
            {action && <div className="mt-1">{action}</div>}
        </div>
    );
}

export function ErrorState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
    return (
        <EmptyState
            title={title}
            text={text}
            action={action}
            icon={<CircleAlert size={26} className="text-clay" />}
        />
    );
}

/* ---------- Progress ---------- */

export function Progress({ value, label, tone = 'ink' }: { value: number; label?: string; tone?: 'ink' | 'moss' | 'clay' }) {
    const pct = Math.max(0, Math.min(100, value));
    return (
        <div
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={label}
            className="h-1.5 overflow-hidden rounded-full bg-ink/[0.08]"
        >
            <motion.div
                className={cx('h-full rounded-full', tone === 'ink' && 'bg-ink', tone === 'moss' && 'bg-moss', tone === 'clay' && 'bg-clay')}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
        </div>
    );
}

/* ---------- Switch / Checkbox / Radio ---------- */

export function Switch({
    checked,
    onChange,
    label,
    disabled,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    disabled?: boolean;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={cx(
                'focus-ring relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50',
                checked ? 'bg-ink' : 'bg-line-strong',
            )}
        >
            <span
                className={cx(
                    'absolute top-0.5 h-5 w-5 rounded-full bg-paper shadow transition-[inset-inline-start] duration-200',
                    checked ? 'start-[18px]' : 'start-0.5',
                )}
            />
        </button>
    );
}

export function Checkbox({
    checked,
    onChange,
    label,
    indeterminate,
    hideLabel,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    label: string;
    indeterminate?: boolean;
    hideLabel?: boolean;
}) {
    return (
        <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm">
            <input
                type="checkbox"
                className="peer sr-only"
                checked={checked}
                aria-label={hideLabel ? label : undefined}
                onChange={(e) => onChange(e.target.checked)}
            />
            <span
                aria-hidden
                className={cx(
                    'grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-pencil-deep',
                    checked || indeterminate ? 'border-ink bg-ink text-paper' : 'border-line-strong bg-card',
                )}
            >
                {indeterminate ? <span className="h-0.5 w-2 rounded bg-paper" /> : checked && <Check size={13} strokeWidth={3} />}
            </span>
            {!hideLabel && <span>{label}</span>}
        </label>
    );
}

export function RadioGroup<T extends string>({
    value,
    onChange,
    options,
    label,
}: {
    value: T;
    onChange: (v: T) => void;
    options: Array<{ value: T; label: string; hint?: string }>;
    label: string;
}) {
    return (
        <div role="radiogroup" aria-label={label} className="grid gap-2">
            {options.map((o) => {
                const on = o.value === value;
                return (
                    <button
                        key={o.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => onChange(o.value)}
                        className={cx(
                            'focus-ring flex items-start gap-3 rounded-xl border p-3 text-start transition-colors',
                            on ? 'border-ink bg-card' : 'border-line hover:border-line-strong',
                        )}
                    >
                        <span
                            className={cx(
                                'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                                on ? 'border-ink' : 'border-line-strong',
                            )}
                        >
                            {on && <span className="h-2 w-2 rounded-full bg-ink" />}
                        </span>
                        <span>
                            <span className="block text-sm font-medium">{o.label}</span>
                            {o.hint && <span className="block text-xs text-muted">{o.hint}</span>}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}

/* ---------- Disclosure (collapsible section) ---------- */

const OpenContext = createContext(false);
export function Disclosure({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
    const [open, setOpen] = useState(defaultOpen);
    const id = useId();
    return (
        <OpenContext.Provider value={open}>
            <div className="rounded-xl border border-line bg-card">
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={id}
                    onClick={() => setOpen(!open)}
                    className="focus-ring flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-start text-sm font-medium"
                >
                    {title}
                    <motion.span animate={{ rotate: open ? 180 : 0 }} className="text-muted">
                        ▾
                    </motion.span>
                </button>
                <AnimatePresence initial={false}>
                    {open && (
                        <motion.div
                            id={id}
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                            className="overflow-hidden"
                        >
                            <div className="border-t border-line px-4 py-3 text-sm text-muted">{children}</div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </OpenContext.Provider>
    );
}
export const useDisclosureOpen = () => useContext(OpenContext);
