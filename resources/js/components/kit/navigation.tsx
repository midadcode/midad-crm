import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, MoreHorizontal, Search, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { IconButton } from './primitives';

/* ---------- Pagination with page numbers ---------- */

function pageList(current: number, last: number): Array<number | '…'> {
    if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
    const set = new Set([1, last, current, current - 1, current + 1].filter((n) => n >= 1 && n <= last));
    const sorted = [...set].sort((a, b) => a - b);
    const out: Array<number | '…'> = [];
    sorted.forEach((n, i) => {
        if (i > 0 && n - sorted[i - 1] > 1) out.push('…');
        out.push(n);
    });
    return out;
}

export function Pagination({
    page,
    last,
    total,
    onPage,
}: {
    page: number;
    last: number;
    total: number;
    onPage: (n: number) => void;
}) {
    const { t, number } = useI18n();
    if (last <= 1) return null;
    return (
        <nav
            aria-label={t('common.page')}
            className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-muted"
        >
            <span className="tabular-nums">
                {t('common.page')} {number(page)} {t('common.of')} {number(last)} · {number(total)} {t('common.total')}
            </span>
            <div className="flex items-center gap-1">
                <IconButton label={t('common.prev')} disabled={page <= 1} onClick={() => onPage(page - 1)} className="h-8 w-8">
                    <ChevronLeft size={16} className="rtl:rotate-180" />
                </IconButton>
                <div className="hidden items-center gap-1 sm:flex">
                    {pageList(page, last).map((n, i) =>
                        n === '…' ? (
                            <span key={`g${i}`} className="px-1 text-faint">
                                …
                            </span>
                        ) : (
                            <button
                                key={n}
                                aria-current={n === page ? 'page' : undefined}
                                onClick={() => onPage(n)}
                                className={cx(
                                    'focus-ring h-8 min-w-8 rounded-lg px-2 text-[13px] font-medium tabular-nums transition-colors',
                                    n === page ? 'bg-ink text-paper' : 'hover:bg-ink/[0.06]',
                                )}
                            >
                                {number(n)}
                            </button>
                        ),
                    )}
                </div>
                <IconButton label={t('common.next')} disabled={page >= last} onClick={() => onPage(page + 1)} className="h-8 w-8">
                    <ChevronRight size={16} className="rtl:rotate-180" />
                </IconButton>
            </div>
        </nav>
    );
}

/* ---------- FilterBar: search + controls + active chips ---------- */

export type ActiveFilter = { key: string; label: string; onRemove: () => void };

export function FilterBar({
    search,
    onSearch,
    placeholder,
    children,
    active = [],
    onClear,
    trailing,
}: {
    search?: string;
    onSearch?: (v: string) => void;
    placeholder?: string;
    children?: ReactNode;
    active?: ActiveFilter[];
    onClear?: () => void;
    trailing?: ReactNode;
}) {
    const { t } = useI18n();
    return (
        <div className="mb-4 grid gap-3">
            <div className="flex flex-wrap items-center gap-3">
                {onSearch && (
                    <label className="relative block w-full md:w-72">
                        <span className="sr-only">{t('common.search')}</span>
                        <Search size={16} className="pointer-events-none absolute inset-y-0 start-3 my-auto text-faint" />
                        <input
                            type="search"
                            value={search ?? ''}
                            onChange={(e) => onSearch(e.target.value)}
                            placeholder={placeholder}
                            className="focus-ring h-10 w-full rounded-lg border border-line-strong bg-card ps-9 pe-3 text-sm transition placeholder:text-faint hover:border-ink/40 focus:border-ink"
                        />
                    </label>
                )}
                {children}
                {trailing && <div className="ms-auto flex items-center gap-2">{trailing}</div>}
            </div>
            <AnimatePresence initial={false}>
                {active.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="flex flex-wrap items-center gap-2 overflow-hidden"
                    >
                        {active.map((f) => (
                            <span
                                key={f.key}
                                className="inline-flex items-center gap-1 rounded-full bg-ink/[0.07] py-1 pe-1 ps-3 text-xs font-medium"
                            >
                                {f.label}
                                <button
                                    aria-label={`${t('common.clearFilters')}: ${f.label}`}
                                    onClick={f.onRemove}
                                    className="focus-ring grid h-5 w-5 place-items-center rounded-full hover:bg-ink/10"
                                >
                                    <X size={12} />
                                </button>
                            </span>
                        ))}
                        {onClear && (
                            <button onClick={onClear} className="focus-ring rounded px-1 text-xs text-muted underline-offset-4 hover:text-ink hover:underline">
                                {t('common.clearFilters')}
                            </button>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ---------- Menu (row actions) ---------- */

export type MenuItem = { label: string; icon?: ReactNode; onSelect: () => void; danger?: boolean; hidden?: boolean };

export function Menu({ items, label }: { items: MenuItem[]; label?: string }) {
    const { t } = useI18n();
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const visible = items.filter((i) => !i.hidden);

    useEffect(() => {
        if (!open) return;
        const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
        const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', esc);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', esc);
        };
    }, [open]);

    if (visible.length === 0) return null;
    return (
        <div ref={box} className="relative z-10 inline-block">
            <IconButton label={label ?? t('common.actions')} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="h-8 w-8">
                <MoreHorizontal size={17} />
            </IconButton>
            <AnimatePresence>
                {open && (
                    <motion.ul
                        role="menu"
                        initial={{ opacity: 0, scale: 0.96, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.12 }}
                        className="absolute end-0 top-full z-40 mt-1 min-w-44 origin-top-right rounded-xl border border-line-strong bg-card p-1 shadow-[0_12px_32px_-12px_rgb(28_27_25/0.3)] rtl:origin-top-left"
                    >
                        {visible.map((item) => (
                            <li key={item.label} role="none">
                                <button
                                    role="menuitem"
                                    onClick={() => {
                                        setOpen(false);
                                        item.onSelect();
                                    }}
                                    className={cx(
                                        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-sm transition-colors',
                                        item.danger ? 'text-clay hover:bg-clay/10' : 'hover:bg-ink/[0.06]',
                                    )}
                                >
                                    {item.icon}
                                    {item.label}
                                </button>
                            </li>
                        ))}
                    </motion.ul>
                )}
            </AnimatePresence>
        </div>
    );
}
