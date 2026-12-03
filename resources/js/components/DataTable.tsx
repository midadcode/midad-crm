import { Link } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown, ArrowUp, ChevronsUpDown, Search, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Checkbox, EmptyState } from '@/components/kit/primitives';
import { Pagination } from '@/components/kit/navigation';
import { Card, Skeleton, cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import type { Paginator } from '@/lib/api';

export type Column<T> = {
    header: string;
    cell: (row: T) => ReactNode;
    className?: string;
    /** hidden below the md breakpoint */
    desktopOnly?: boolean;
    align?: 'end';
    /** Makes the header sortable. Sorts the loaded rows unless the table is given onSort. */
    sortValue?: (row: T) => string | number | null;
    /** Server-side sort key passed to onSort. */
    sortKey?: string;
    /** Left out of the mobile card. */
    cardHide?: boolean;
    /** Plain value for CSV export. Columns without one are skipped. */
    exportValue?: (row: T) => string | number | null;
};

export type Sort = { key: string; dir: 'asc' | 'desc' };

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
    return (
        <label className="relative block w-full md:w-72">
            <Search size={16} className="pointer-events-none absolute inset-y-0 start-3 my-auto text-faint" />
            <input
                type="search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                className="focus-ring h-10 w-full rounded-lg border border-line-strong bg-card ps-9 pe-3 text-sm transition placeholder:text-faint hover:border-ink/40 focus:border-ink"
            />
        </label>
    );
}

export function Segmented<V extends string>({
    value,
    options,
    onChange,
    id,
}: {
    value: V;
    options: Array<{ value: V; label: string }>;
    onChange: (v: V) => void;
    id: string;
}) {
    return (
        <div className="scroll-thin inline-flex max-w-full overflow-x-auto rounded-lg bg-ink/[0.06] p-1">
            {options.map((o) => (
                <button
                    key={o.value}
                    onClick={() => onChange(o.value)}
                    className={cx(
                        'focus-ring relative h-8 shrink-0 rounded-md px-3.5 text-[13px] font-medium transition-colors',
                        value === o.value ? 'text-ink' : 'text-muted hover:text-ink',
                    )}
                >
                    {value === o.value && (
                        <motion.span
                            layoutId={`seg-${id}`}
                            className="absolute inset-0 rounded-md bg-card shadow-sm"
                            transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                        />
                    )}
                    <span className="relative">{o.label}</span>
                </button>
            ))}
        </div>
    );
}

export function DataTable<T extends { id: number }>({
    columns,
    page,
    loading,
    href,
    onRow,
    onPage,
    emptyText,
    emptyTitle,
    emptyAction,
    selectable,
    selected,
    onSelect,
    bulkActions,
    sort,
    onSort,
}: {
    columns: Column<T>[];
    page: Paginator<T> | null;
    loading: boolean;
    href?: (row: T) => string;
    onRow?: (row: T) => void;
    onPage: (n: number) => void;
    emptyText: string;
    emptyTitle?: string;
    emptyAction?: ReactNode;
    selectable?: boolean;
    selected?: number[];
    onSelect?: (ids: number[]) => void;
    /** Rendered in the bar that replaces the header while rows are selected. */
    bulkActions?: (ids: number[]) => ReactNode;
    sort?: Sort | null;
    onSort?: (sort: Sort | null) => void;
}) {
    const { t, number } = useI18n();
    const [localSort, setLocalSort] = useState<Sort | null>(null);
    const activeSort = onSort ? (sort ?? null) : localSort;
    const setSort = onSort ?? setLocalSort;
    const ids = selected ?? [];

    const rows = useMemo(() => {
        const list = page?.data ?? [];
        if (onSort || !activeSort) return list;
        const col = columns.find((c, i) => (c.sortKey ?? String(i)) === activeSort.key);
        if (!col?.sortValue) return list;
        const get = col.sortValue;
        const dir = activeSort.dir === 'asc' ? 1 : -1;
        return [...list].sort((a, b) => {
            const x = get(a);
            const y = get(b);
            if (x === y) return 0;
            if (x === null) return 1;
            if (y === null) return -1;
            return (x < y ? -1 : 1) * dir;
        });
    }, [page, columns, activeSort, onSort]);

    const allOn = rows.length > 0 && rows.every((r) => ids.includes(r.id));
    const toggleAll = () => onSelect?.(allOn ? ids.filter((id) => !rows.some((r) => r.id === id)) : [...new Set([...ids, ...rows.map((r) => r.id)])]);
    const toggle = (id: number) => onSelect?.(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

    const cycle = (key: string) => {
        if (activeSort?.key !== key) setSort({ key, dir: 'asc' });
        else if (activeSort.dir === 'asc') setSort({ key, dir: 'desc' });
        else setSort(null);
    };

    const first = columns[0];
    const rest = columns.slice(1).filter((c) => !c.desktopOnly && !c.cardHide && c.header);
    const trailing = columns.filter((c, i) => i > 0 && !c.header);

    return (
        <Card className="overflow-hidden">
            <AnimatePresence initial={false}>
                {selectable && ids.length > 0 && (
                    <motion.div
                        key="bulk"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="flex flex-wrap items-center gap-3 border-b border-line bg-ink px-4 py-2.5 text-sm text-paper">
                            <span className="tabular-nums">
                                {number(ids.length)} {t('common.selected')}
                            </span>
                            <div className="flex flex-1 flex-wrap items-center gap-2">{bulkActions?.(ids)}</div>
                            <button
                                onClick={() => onSelect?.([])}
                                aria-label={t('common.clearSel')}
                                className="focus-ring grid h-8 w-8 place-items-center rounded-lg text-paper/70 hover:bg-paper/10 hover:text-paper"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* desktop table */}
            <table className="hidden w-full border-collapse text-start text-sm md:table">
                <thead>
                    <tr className="border-b border-line text-xs text-muted">
                        {selectable && (
                            <th className="w-11 ps-4">
                                <Checkbox hideLabel checked={allOn} indeterminate={!allOn && ids.length > 0} onChange={toggleAll} label={t('common.selectAll')} />
                            </th>
                        )}
                        {columns.map((c, i) => {
                            const key = c.sortKey ?? String(i);
                            const sortable = !!c.sortValue || (!!onSort && !!c.sortKey);
                            const on = activeSort?.key === key;
                            return (
                                <th
                                    key={i}
                                    aria-sort={on ? (activeSort!.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                                    className={cx('px-4 py-3 text-start font-medium', c.align === 'end' && 'text-end')}
                                >
                                    {sortable ? (
                                        <button
                                            onClick={() => cycle(key)}
                                            className={cx(
                                                'focus-ring -mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors hover:text-ink',
                                                on && 'text-ink',
                                            )}
                                        >
                                            {c.header}
                                            {on ? (
                                                activeSort!.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />
                                            ) : (
                                                <ChevronsUpDown size={13} className="opacity-40" />
                                            )}
                                        </button>
                                    ) : (
                                        c.header
                                    )}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody className={cx('transition-opacity', loading && page && 'opacity-50')}>
                    {!page &&
                        Array.from({ length: 6 }).map((_, r) => (
                            <tr key={r} className="border-b border-line last:border-0">
                                {selectable && <td />}
                                {columns.map((_c, i) => (
                                    <td key={i} className="px-4 py-4">
                                        <Skeleton className="h-4 w-3/4" />
                                    </td>
                                ))}
                            </tr>
                        ))}
                    <AnimatePresence initial>
                    {rows.map((row, r) => (
                        <motion.tr
                            key={row.id}
                            layout="position"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -16, transition: { duration: 0.18 } }}
                            transition={{ delay: Math.min(r, 10) * 0.025, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                            className={cx(
                                'group relative border-b border-line last:border-0 hover:bg-pencil/[0.09]',
                                ids.includes(row.id) && 'bg-pencil/[0.14]',
                            )}
                        >
                            {selectable && (
                                <td className="relative z-10 w-11 ps-4">
                                    <Checkbox hideLabel checked={ids.includes(row.id)} onChange={() => toggle(row.id)} label={t('common.selectRow')} />
                                </td>
                            )}
                            {columns.map((c, i) => (
                                <td key={i} className={cx('px-4 py-3.5 align-middle', c.align === 'end' && 'text-end', c.className)}>
                                    {i === 0 && href ? (
                                        <Link href={href(row)} className="focus-ring block rounded after:absolute after:inset-0">
                                            {c.cell(row)}
                                        </Link>
                                    ) : i === 0 && onRow ? (
                                        <button type="button" onClick={() => onRow(row)} className="focus-ring block w-full rounded text-start after:absolute after:inset-0">
                                            {c.cell(row)}
                                        </button>
                                    ) : (
                                        c.cell(row)
                                    )}
                                </td>
                            ))}
                        </motion.tr>
                    ))}
                    </AnimatePresence>
                </tbody>
            </table>

            {/* mobile cards */}
            <ul className={cx('divide-y divide-line md:hidden', loading && page && 'opacity-50')}>
                {!page &&
                    Array.from({ length: 4 }).map((_, r) => (
                        <li key={r} className="grid gap-2 p-4">
                            <Skeleton className="h-4 w-1/2" />
                            <Skeleton className="h-3 w-3/4" />
                        </li>
                    ))}
                <AnimatePresence initial>
                {rows.map((row, r) => {
                    const title = first?.cell(row);
                    return (
                        <motion.li
                            key={row.id}
                            layout="position"
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, x: -16, transition: { duration: 0.18 } }}
                            transition={{ delay: Math.min(r, 8) * 0.03, duration: 0.3 }}
                            className={cx('relative p-4', ids.includes(row.id) && 'bg-pencil/[0.14]')}
                        >
                            <div className="flex items-start gap-3">
                                {selectable && (
                                    <span className="relative z-10 pt-0.5">
                                        <Checkbox hideLabel checked={ids.includes(row.id)} onChange={() => toggle(row.id)} label={t('common.selectRow')} />
                                    </span>
                                )}
                                <div className="min-w-0 flex-1">
                                    {href ? (
                                        <Link href={href(row)} className="focus-ring block rounded after:absolute after:inset-0">
                                            {title}
                                        </Link>
                                    ) : onRow ? (
                                        <button type="button" onClick={() => onRow(row)} className="focus-ring block w-full rounded text-start after:absolute after:inset-0">
                                            {title}
                                        </button>
                                    ) : (
                                        title
                                    )}
                                </div>
                                {trailing.map((c, i) => (
                                    <span key={i} className="relative z-10">
                                        {c.cell(row)}
                                    </span>
                                ))}
                            </div>
                            {rest.length > 0 && (
                                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px]">
                                    {rest.slice(0, 6).map((c, i) => (
                                        <div key={i} className="min-w-0">
                                            <dt className="text-xs text-faint">{c.header}</dt>
                                            <dd className="mt-0.5 min-w-0 truncate">{c.cell(row)}</dd>
                                        </div>
                                    ))}
                                </dl>
                            )}
                        </motion.li>
                    );
                })}
                </AnimatePresence>
            </ul>

            {page && rows.length === 0 && <EmptyState title={emptyTitle ?? emptyText} text={emptyTitle ? emptyText : undefined} action={emptyAction} />}
            {page && <Pagination page={page.current_page} last={page.last_page} total={page.total} onPage={onPage} />}
        </Card>
    );
}
