import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react';
import { Bold, GripVertical, Italic, Link2, List, ListOrdered, Loader2, Search, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Skeleton, cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

const ease = [0.16, 1, 0.3, 1] as const;
const box = 'rounded-lg border border-line bg-card text-sm transition-colors focus-within:border-ink hover:border-line-strong';

/* ---------- ContextMenu ---------- */

export type ContextItem = { label: string; icon?: ReactNode; danger?: boolean; onSelect: () => void };

/** Right click (or long press on touch) opens the menu at the pointer. */
export function ContextMenu({ items, children, className }: { items: ContextItem[]; children: ReactNode; className?: string }) {
    const [at, setAt] = useState<{ x: number; y: number } | null>(null);
    const timer = useRef<number>(0);
    useEffect(() => {
        if (!at) return;
        const close = () => setAt(null);
        const esc = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && close();
        window.addEventListener('mousedown', close);
        window.addEventListener('scroll', close, true);
        window.addEventListener('keydown', esc);
        return () => {
            window.removeEventListener('mousedown', close);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('keydown', esc);
        };
    }, [at]);
    const open = (x: number, y: number) => setAt({ x: Math.min(x, window.innerWidth - 200), y: Math.min(y, window.innerHeight - items.length * 40 - 16) });
    return (
        <div
            className={className}
            onContextMenu={(e) => {
                e.preventDefault();
                open(e.clientX, e.clientY);
            }}
            onTouchStart={(e) => {
                const t = e.touches[0];
                timer.current = window.setTimeout(() => open(t.clientX, t.clientY), 520);
            }}
            onTouchEnd={() => clearTimeout(timer.current)}
            onTouchMove={() => clearTimeout(timer.current)}
        >
            {children}
            <AnimatePresence>
                {at && (
                    <motion.ul
                        role="menu"
                        onMouseDown={(e) => e.stopPropagation()}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.12 }}
                        style={{ position: 'fixed', left: at.x, top: at.y }}
                        className="z-[90] min-w-44 rounded-xl border border-line-strong bg-card p-1 shadow-[0_12px_32px_-12px_rgb(28_27_25/0.3)]"
                    >
                        {items.map((it) => (
                            <li key={it.label} role="none">
                                <button
                                    role="menuitem"
                                    onClick={() => {
                                        setAt(null);
                                        it.onSelect();
                                    }}
                                    className={cx('flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm transition-colors', it.danger ? 'text-clay hover:bg-clay/10' : 'hover:bg-ink/[0.06]')}
                                >
                                    {it.icon}
                                    {it.label}
                                </button>
                            </li>
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ---------- Combobox (async search) ---------- */

export type ComboOption = { value: string; label: string; hint?: string };

export function Combobox({
    value,
    onChange,
    search,
    placeholder,
    emptyText,
    label,
    minChars = 0,
}: {
    value: ComboOption | null;
    onChange: (o: ComboOption | null) => void;
    search: (q: string) => Promise<ComboOption[]>;
    placeholder: string;
    emptyText: string;
    label: string;
    minChars?: number;
}) {
    const [q, setQ] = useState('');
    const [open, setOpen] = useState(false);
    const [rows, setRows] = useState<ComboOption[]>([]);
    const [busy, setBusy] = useState(false);
    const [active, setActive] = useState(0);
    const root = useRef<HTMLDivElement>(null);
    const id = useId();
    const run = useRef(0);

    useEffect(() => {
        if (!open || q.length < minChars) return;
        const n = ++run.current;
        setBusy(true);
        const h = setTimeout(() => {
            search(q)
                .then((r) => run.current === n && (setRows(r), setActive(0)))
                .finally(() => run.current === n && setBusy(false));
        }, 220);
        return () => clearTimeout(h);
    }, [q, open, minChars, search]);

    useEffect(() => {
        const down = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
        document.addEventListener('mousedown', down);
        return () => document.removeEventListener('mousedown', down);
    }, []);

    const pick = (o: ComboOption) => {
        onChange(o);
        setQ('');
        setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(rows.length - 1, a + 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
        } else if (e.key === 'Enter' && open && rows[active]) {
            e.preventDefault();
            pick(rows[active]);
        } else if (e.key === 'Escape') setOpen(false);
    };

    return (
        <div ref={root} className="relative">
            <div className={cx(box, 'flex h-10 items-center gap-2 px-3')}>
                <Search size={15} className="shrink-0 text-muted" />
                {value && !open ? (
                    <button type="button" className="focus-ring flex-1 truncate text-start" onClick={() => setOpen(true)}>
                        {value.label}
                    </button>
                ) : (
                    <input
                        role="combobox"
                        aria-label={label}
                        aria-expanded={open}
                        aria-controls={id}
                        aria-activedescendant={open && rows[active] ? `${id}-${active}` : undefined}
                        value={q}
                        placeholder={value?.label ?? placeholder}
                        onFocus={() => setOpen(true)}
                        onChange={(e) => {
                            setQ(e.target.value);
                            setOpen(true);
                        }}
                        onKeyDown={key}
                        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-faint"
                    />
                )}
                {busy && <Loader2 size={15} className="animate-spin text-muted" />}
                {value && !busy && (
                    <button type="button" aria-label="clear" onClick={() => onChange(null)} className="focus-ring grid h-6 w-6 place-items-center rounded text-muted hover:text-ink">
                        <X size={14} />
                    </button>
                )}
            </div>
            <AnimatePresence>
                {open && (
                    <motion.ul
                        id={id}
                        role="listbox"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.14 }}
                        className="scroll-thin absolute inset-x-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-line-strong bg-card p-1 shadow-xl"
                    >
                        {busy && rows.length === 0 &&
                            [0, 1, 2].map((i) => (
                                <li key={i} className="px-3 py-2.5">
                                    <Skeleton className="h-4 w-2/3" />
                                </li>
                            ))}
                        {!busy && rows.length === 0 && <li className="px-3 py-3 text-sm text-muted">{emptyText}</li>}
                        {rows.map((o, i) => (
                            <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={value?.value === o.value}>
                                <button
                                    type="button"
                                    onMouseEnter={() => setActive(i)}
                                    onClick={() => pick(o)}
                                    className={cx('flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-start text-sm', i === active && 'bg-pencil/25')}
                                >
                                    <span className="truncate">{o.label}</span>
                                    {o.hint && <span className="shrink-0 text-xs text-muted">{o.hint}</span>}
                                </button>
                            </li>
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ---------- TagInput ---------- */

export function TagInput({ value, onChange, placeholder, label, max }: { value: string[]; onChange: (v: string[]) => void; placeholder: string; label: string; max?: number }) {
    const [text, setText] = useState('');
    const add = (raw: string) => {
        const t = raw.trim();
        if (!t || value.includes(t) || (max && value.length >= max)) return;
        onChange([...value, t]);
        setText('');
    };
    return (
        <div className={cx(box, 'flex min-h-10 flex-wrap items-center gap-1.5 p-1.5')}>
            <AnimatePresence initial={false}>
                {value.map((t) => (
                    <motion.span
                        key={t}
                        layout
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.16 }}
                        className="inline-flex items-center gap-1 rounded-md bg-ink/[0.07] py-1 ps-2.5 pe-1 text-[13px]"
                    >
                        {t}
                        <button type="button" aria-label={`remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="focus-ring grid h-5 w-5 place-items-center rounded text-muted hover:bg-clay/15 hover:text-clay">
                            <X size={12} />
                        </button>
                    </motion.span>
                ))}
            </AnimatePresence>
            <input
                aria-label={label}
                value={text}
                placeholder={value.length ? '' : placeholder}
                onChange={(e) => (e.target.value.endsWith(',') || e.target.value.endsWith('،') ? add(e.target.value.slice(0, -1)) : setText(e.target.value))}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        add(text);
                    } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
                }}
                onBlur={() => add(text)}
                className="min-w-24 flex-1 bg-transparent px-1.5 py-1 outline-none placeholder:text-faint"
            />
        </div>
    );
}

/* ---------- RichText ---------- */

const allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'P', 'BR', 'A', 'DIV']);

/** Strips everything but a small set of formatting tags. Always sanitize again on the server before storing. */
export function sanitizeHtml(html: string): string {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const walk = (node: Element) => {
        [...node.children].forEach((el) => {
            walk(el);
            if (!allowed.has(el.tagName)) el.replaceWith(...el.childNodes);
            else
                [...el.attributes].forEach((a) => {
                    const safe = el.tagName === 'A' && a.name === 'href' && /^(https?:|mailto:)/i.test(a.value);
                    if (!safe) el.removeAttribute(a.name);
                });
        });
    };
    walk(doc.body);
    return doc.body.innerHTML;
}

export function RichText({ value, onChange, label, placeholder, minHeight = 120 }: { value: string; onChange: (html: string) => void; label: string; placeholder?: string; minHeight?: number }) {
    const ref = useRef<HTMLDivElement>(null);
    const [empty, setEmpty] = useState(!value);
    useEffect(() => {
        if (ref.current && document.activeElement !== ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = sanitizeHtml(value);
    }, [value]);
    const cmd = (c: string, arg?: string) => {
        ref.current?.focus();
        document.execCommand(c, false, arg);
        emit();
    };
    const emit = () => {
        const html = sanitizeHtml(ref.current?.innerHTML ?? '');
        setEmpty(!ref.current?.textContent);
        onChange(html);
    };
    const tools: [string, ReactNode, () => void][] = [
        ['bold', <Bold size={15} />, () => cmd('bold')],
        ['italic', <Italic size={15} />, () => cmd('italic')],
        ['bullets', <List size={15} />, () => cmd('insertUnorderedList')],
        ['numbered', <ListOrdered size={15} />, () => cmd('insertOrderedList')],
        ['link', <Link2 size={15} />, () => {
            const url = window.prompt('https://');
            if (url && /^(https?:|mailto:)/i.test(url)) cmd('createLink', url);
        }],
    ];
    return (
        <div className={cx(box, 'overflow-hidden')}>
            <div className="flex gap-0.5 border-b border-line bg-ink/[0.03] p-1" role="toolbar" aria-label={label}>
                {tools.map(([name, icon, run]) => (
                    <button key={name} type="button" aria-label={name} onMouseDown={(e) => e.preventDefault()} onClick={run} className="focus-ring grid h-8 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-ink/[0.08] hover:text-ink">
                        {icon}
                    </button>
                ))}
            </div>
            <div className="relative">
                {empty && placeholder && <span className="pointer-events-none absolute start-3 top-2.5 text-faint">{placeholder}</span>}
                <div
                    ref={ref}
                    role="textbox"
                    aria-multiline
                    aria-label={label}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={emit}
                    style={{ minHeight }}
                    className="prose-sm px-3 py-2.5 outline-none [&_a]:text-teal [&_a]:underline [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5"
                />
            </div>
        </div>
    );
}

/* ---------- SortableList ---------- */

function SortRow<T>({ item, children, dragLabel }: { item: T; children: ReactNode; dragLabel: string }) {
    const controls = useDragControls();
    return (
        <Reorder.Item value={item} dragListener={false} dragControls={controls} whileDrag={{ scale: 1.02, boxShadow: '0 12px 30px -10px rgb(0 0 0 / 0.3)' }} className="relative flex items-center gap-2 rounded-xl border border-line bg-card px-2 py-2 text-sm">
            <button type="button" aria-label={dragLabel} onPointerDown={(e) => controls.start(e)} className="focus-ring grid h-8 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-faint hover:bg-ink/[0.06] hover:text-ink active:cursor-grabbing">
                <GripVertical size={16} />
            </button>
            <div className="min-w-0 flex-1">{children}</div>
        </Reorder.Item>
    );
}

export function SortableList<T>({ items, onChange, render, getKey, dragLabel }: { items: T[]; onChange: (items: T[]) => void; render: (item: T, index: number) => ReactNode; getKey: (item: T) => string; dragLabel: string }) {
    return (
        <Reorder.Group axis="y" values={items} onReorder={onChange} className="grid gap-2">
            {items.map((it, i) => (
                <SortRow key={getKey(it)} item={it} dragLabel={dragLabel}>
                    {render(it, i)}
                </SortRow>
            ))}
        </Reorder.Group>
    );
}

/* ---------- Kanban ---------- */

export type KanbanColumn = { id: string; title: string; tone?: string; hint?: ReactNode };

/** Drag cards between columns (mouse and touch via the drop targets), or use the move select on each card. */
export function KanbanBoard<T extends { id: number | string }>({
    columns,
    items,
    columnOf,
    onMove,
    renderCard,
    moveLabel,
    emptyText,
}: {
    columns: KanbanColumn[];
    items: T[];
    columnOf: (item: T) => string;
    onMove: (item: T, to: string) => void;
    renderCard: (item: T) => ReactNode;
    moveLabel: string;
    emptyText: string;
}) {
    const [over, setOver] = useState<string | null>(null);
    const [drag, setDrag] = useState<string | number | null>(null);
    return (
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0 scroll-thin">
            {columns.map((col) => {
                const list = items.filter((i) => columnOf(i) === col.id);
                return (
                    <section
                        key={col.id}
                        aria-label={col.title}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setOver(col.id);
                        }}
                        onDragLeave={() => setOver((o) => (o === col.id ? null : o))}
                        onDrop={() => {
                            const it = items.find((i) => i.id === drag);
                            if (it && columnOf(it) !== col.id) onMove(it, col.id);
                            setOver(null);
                            setDrag(null);
                        }}
                        className={cx('w-72 shrink-0 snap-start rounded-2xl bg-ink/[0.04] p-2.5 transition-colors duration-200 md:w-[18.5rem]', over === col.id && 'bg-pencil/25 ring-2 ring-pencil')}
                    >
                        <header className="mb-2.5 flex items-center justify-between px-1.5 pt-0.5">
                            <h3 className="flex items-center gap-2 text-[13px] font-semibold">
                                <span className="size-2 rounded-full" style={{ background: col.tone ?? 'currentColor' }} aria-hidden />
                                {col.title}
                            </h3>
                            <span className="rounded-full bg-ink/[0.07] px-2 text-xs tabular-nums text-muted">{list.length}</span>
                        </header>
                        <div className="grid gap-2">
                            <AnimatePresence initial={false}>
                                {list.map((it) => (
                                    <motion.article
                                        key={it.id}
                                        layout
                                        initial={{ opacity: 0, scale: 0.96 }}
                                        animate={{ opacity: drag === it.id ? 0.45 : 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.96 }}
                                        transition={{ duration: 0.2, ease }}
                                        draggable
                                        onDragStart={() => setDrag(it.id)}
                                        onDragEnd={() => {
                                            setDrag(null);
                                            setOver(null);
                                        }}
                                        className="cursor-grab rounded-xl border border-line bg-card p-3 text-sm shadow-sm active:cursor-grabbing"
                                    >
                                        {renderCard(it)}
                                        <select
                                            aria-label={moveLabel}
                                            value={col.id}
                                            onChange={(e) => onMove(it, e.target.value)}
                                            className="focus-ring mt-2.5 h-8 w-full rounded-lg border border-line bg-paper px-2 text-xs text-muted md:hidden"
                                        >
                                            {columns.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.title}
                                                </option>
                                            ))}
                                        </select>
                                    </motion.article>
                                ))}
                            </AnimatePresence>
                            {list.length === 0 && <p className="rounded-xl border border-dashed border-line-strong px-3 py-6 text-center text-xs text-muted">{emptyText}</p>}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}

/* ---------- Skeleton loaders ---------- */

export function SkeletonText({ lines = 3 }: { lines?: number }) {
    return (
        <div className="grid gap-2" aria-hidden>
            {Array.from({ length: lines }).map((_, i) => (
                <Skeleton key={i} className={cx('h-3.5', i === lines - 1 ? 'w-2/3' : 'w-full')} />
            ))}
        </div>
    );
}

export function SkeletonCard() {
    return (
        <div className="rounded-2xl border border-line bg-card p-5" aria-hidden>
            <div className="mb-4 flex items-center gap-3">
                <Skeleton className="size-10 rounded-full" />
                <div className="grid flex-1 gap-2">
                    <Skeleton className="h-3.5 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                </div>
            </div>
            <SkeletonText />
        </div>
    );
}
