import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, X } from 'lucide-react';
import { cloneElement, useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { cx } from '@/components/ui';

export const inputClass =
    'focus-ring h-11 w-full rounded-lg border bg-card px-3 text-sm transition placeholder:text-faint hover:border-ink/40 focus:border-ink disabled:cursor-not-allowed disabled:bg-ink/[0.04] disabled:text-muted';

const border = (invalid?: boolean) => (invalid ? 'border-clay' : 'border-line-strong');

/** Label, hint and error around any control. The control gets the id for aria wiring. */
export function Field({
    label,
    hint,
    error,
    optional,
    optionalLabel = 'Optional',
    className,
    children,
}: {
    label: string;
    hint?: string;
    error?: string | null;
    optional?: boolean;
    optionalLabel?: string;
    className?: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    children: ReactElement<any>;
}) {
    const id = useId();
    const note = `${id}-note`;
    return (
        <div className={cx('block', className)}>
            <label htmlFor={id} className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-ink/80">
                {label}
                {optional && <span className="text-xs font-normal text-faint">{optionalLabel}</span>}
            </label>
            {cloneElement(children, { id, 'aria-invalid': !!error, 'aria-describedby': error || hint ? note : undefined })}
            <AnimatePresence initial={false} mode="wait">
                {error ? (
                    <motion.p
                        key="e"
                        id={note}
                        role="alert"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="mt-1.5 text-xs text-clay"
                    >
                        {error}
                    </motion.p>
                ) : hint ? (
                    <p key="h" id={note} className="mt-1.5 text-xs text-muted">
                        {hint}
                    </p>
                ) : null}
            </AnimatePresence>
        </div>
    );
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
    return (
        <fieldset className="col-span-2 grid grid-cols-2 gap-x-4 gap-y-5 border-t border-line pt-5 first:border-t-0 first:pt-0">
            <legend className="sr-only">{title}</legend>
            <div className="col-span-2 -mb-1">
                <h3 className="text-sm font-semibold text-ink">{title}</h3>
                {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
            </div>
            {children}
        </fieldset>
    );
}

type Base = { invalid?: boolean };

export function TextInput({ invalid, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & Base) {
    return <input {...rest} className={cx(inputClass, border(invalid), className)} />;
}

export function TextArea({
    invalid,
    className,
    ...rest
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & Base) {
    return <textarea rows={4} {...rest} className={cx(inputClass, 'h-auto py-2.5', border(invalid), className)} />;
}

export function SelectInput({
    invalid,
    options,
    className,
    ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement> & Base & { options: Array<{ value: string; label: string }> }) {
    return (
        <div className="relative">
            <select {...rest} className={cx(inputClass, 'appearance-none pe-9', border(invalid), className)}>
                {options.map((o) => (
                    <option key={o.value} value={o.value}>
                        {o.label}
                    </option>
                ))}
            </select>
            <ChevronDown size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted" />
        </div>
    );
}

/** Number input with a currency suffix; value is in major units. */
export function MoneyInput({
    invalid,
    currency = 'EGP',
    className,
    ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & Base & { currency?: string }) {
    return (
        <div className="relative">
            <input
                {...rest}
                type="number"
                step="0.01"
                inputMode="decimal"
                dir="ltr"
                className={cx(inputClass, 'pe-16 text-start tabular-nums', border(invalid), className)}
            />
            <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted">
                {currency}
            </span>
        </div>
    );
}

/** Chips plus a dropdown of remaining options. */
export function MultiSelect({
    value,
    onChange,
    options,
    placeholder,
    invalid,
    id,
}: {
    value: string[];
    onChange: (v: string[]) => void;
    options: Array<{ value: string; label: string }>;
    placeholder?: string;
    invalid?: boolean;
    id?: string;
}) {
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);

    const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
    const label = (v: string) => options.find((o) => o.value === v)?.label ?? v;

    return (
        <div ref={box} className="relative">
            <button
                id={id}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className={cx(inputClass, 'flex h-auto min-h-11 flex-wrap items-center gap-1.5 py-1.5 pe-9 text-start', border(invalid))}
            >
                {value.length === 0 && <span className="text-faint">{placeholder}</span>}
                {value.map((v) => (
                    <span key={v} className="inline-flex items-center gap-1 rounded-md bg-ink/[0.07] py-0.5 pe-1 ps-2 text-xs font-medium">
                        {label(v)}
                        <span
                            role="button"
                            aria-label={`Remove ${label(v)}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                toggle(v);
                            }}
                            className="grid h-4 w-4 place-items-center rounded hover:bg-ink/10"
                        >
                            <X size={11} />
                        </span>
                    </span>
                ))}
                <ChevronDown size={16} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-muted" />
            </button>
            <AnimatePresence>
                {open && (
                    <motion.ul
                        role="listbox"
                        aria-multiselectable
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15 }}
                        className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-60 overflow-auto rounded-xl border border-line-strong bg-card p-1 shadow-[0_12px_32px_-12px_rgb(28_27_25/0.25)]"
                    >
                        {options.map((o) => {
                            const on = value.includes(o.value);
                            return (
                                <li key={o.value} role="option" aria-selected={on}>
                                    <button
                                        type="button"
                                        onClick={() => toggle(o.value)}
                                        className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-ink/[0.05]"
                                    >
                                        {o.label}
                                        {on && <Check size={15} />}
                                    </button>
                                </li>
                            );
                        })}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}
