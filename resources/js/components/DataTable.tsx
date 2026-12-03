import { Link } from '@inertiajs/react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, Empty, Skeleton, cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import type { Paginator } from '@/lib/api';

export type Column<T> = {
    header: string;
    cell: (row: T) => ReactNode;
    className?: string;
    /** hidden below the md breakpoint */
    desktopOnly?: boolean;
    align?: 'end';
};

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
    emptyAction,
}: {
    columns: Column<T>[];
    page: Paginator<T> | null;
    loading: boolean;
    href?: (row: T) => string;
    onRow?: (row: T) => void;
    onPage: (n: number) => void;
    emptyText: string;
    emptyAction?: ReactNode;
}) {
    const { t, number } = useI18n();
    const rows = page?.data ?? [];

    return (
        <Card className="overflow-hidden">
            <table className="w-full border-collapse text-start text-sm">
                <thead>
                    <tr className="border-b border-line text-xs text-muted">
                        {columns.map((c, i) => (
                            <th
                                key={i}
                                className={cx(
                                    'px-4 py-3 text-start font-medium',
                                    c.desktopOnly && 'hidden md:table-cell',
                                    c.align === 'end' && 'text-end',
                                )}
                            >
                                {c.header}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className={cx('transition-opacity', loading && page && 'opacity-50')}>
                    {!page &&
                        Array.from({ length: 6 }).map((_, r) => (
                            <tr key={r} className="border-b border-line last:border-0">
                                {columns.map((c, i) => (
                                    <td key={i} className={cx('px-4 py-4', c.desktopOnly && 'hidden md:table-cell')}>
                                        <Skeleton className="h-4 w-3/4" />
                                    </td>
                                ))}
                            </tr>
                        ))}
                    {rows.map((row, r) => (
                        <motion.tr
                            key={row.id}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: Math.min(r, 10) * 0.025, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                            className="group relative border-b border-line last:border-0 hover:bg-pencil/[0.09]"
                        >
                            {columns.map((c, i) => (
                                <td
                                    key={i}
                                    className={cx(
                                        'px-4 py-3.5 align-middle',
                                        c.desktopOnly && 'hidden md:table-cell',
                                        c.align === 'end' && 'text-end',
                                        c.className,
                                    )}
                                >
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
                </tbody>
            </table>
            {page && rows.length === 0 && <Empty text={emptyText} action={emptyAction} />}
            {page && page.last_page > 1 && (
                <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[13px] text-muted">
                    <span>
                        {t('common.page')} {number(page.current_page)} {t('common.of')} {number(page.last_page)} ·{' '}
                        {number(page.total)} {t('common.total')}
                    </span>
                    <div className="flex gap-1">
                        <button
                            aria-label={t('common.prev')}
                            disabled={page.current_page <= 1}
                            onClick={() => onPage(page.current_page - 1)}
                            className="focus-ring grid size-8 place-items-center rounded-lg transition hover:bg-ink/[0.06] disabled:opacity-30"
                        >
                            <ChevronLeft size={16} className="rtl:rotate-180" />
                        </button>
                        <button
                            aria-label={t('common.next')}
                            disabled={page.current_page >= page.last_page}
                            onClick={() => onPage(page.current_page + 1)}
                            className="focus-ring grid size-8 place-items-center rounded-lg transition hover:bg-ink/[0.06] disabled:opacity-30"
                        >
                            <ChevronRight size={16} className="rtl:rotate-180" />
                        </button>
                    </div>
                </div>
            )}
        </Card>
    );
}
