import { Head } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { DateRangePicker, ExportButton, Stat, type DateRange } from '@/components/kit';
import { Badge, PageHeader, Reveal, Skeleton, stageTone } from '@/components/ui';
import { useApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Column as Board, Deal } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const lastThirtyDays = (): DateRange => ({ from: new Date(Date.now() - 29 * 864e5), to: new Date() });

export default function Reports() {
    const { t, number, money, compactMoney, stage, date } = useI18n();
    const board = useApi<{ data: Board[] }>('/pipeline');
    const [range, setRange] = useState<DateRange>(lastThirtyDays);

    /** Closed deals (won or lost) whose close date falls inside the range, newest first. */
    const closed = useMemo(() => {
        const from = range.from ? startOfDay(range.from).getTime() : -Infinity;
        const to = startOfDay(range.to ?? range.from ?? new Date()).getTime() + 864e5;
        return (board.data?.data ?? [])
            .filter((c) => c.kind !== 'open')
            .flatMap((c) => c.deals.map((d) => ({ ...d, stage: d.stage ?? c })))
            .filter((d) => d.closed_at && new Date(d.closed_at).getTime() >= from && new Date(d.closed_at).getTime() < to)
            .sort((a, b) => b.closed_at!.localeCompare(a.closed_at!));
    }, [board.data, range]);

    const won = closed.filter((d) => d.stage?.kind === 'won');
    const wonValue = won.reduce((sum, d) => sum + d.amount_cents, 0);

    const columns: Column<Deal>[] = [
        { header: t('deals.title.field'), sortValue: (d) => d.title, exportValue: (d) => d.title, cell: (d) => <span className="font-medium">{d.title}</span> },
        { header: t('deals.company'), desktopOnly: true, exportValue: (d) => d.company?.name ?? '', cell: (d) => d.company?.name ?? <span className="text-faint">—</span> },
        { header: t('common.owner'), desktopOnly: true, exportValue: (d) => d.owner?.name ?? '', cell: (d) => d.owner?.name ?? <span className="text-faint">—</span> },
        { header: t('deals.stage'), exportValue: (d) => (d.stage ? stage(d.stage.name) : ''), cell: (d) => d.stage && <Badge tone={stageTone(d.stage.kind, d.stage.position)}>{stage(d.stage.name)}</Badge> },
        { header: t('reports.closedOn'), desktopOnly: true, sortValue: (d) => d.closed_at, exportValue: (d) => d.closed_at?.slice(0, 10) ?? '', cell: (d) => (d.closed_at ? date(d.closed_at) : '') },
        { header: t('deals.amount'), align: 'end', sortValue: (d) => d.amount_cents, exportValue: (d) => d.amount_cents / 100, cell: (d) => <span className="font-medium tabular-nums">{money(d.amount_cents, d.currency)}</span> },
    ];

    return (
        <>
            <Head title={t('nav.reports')} />
            <PageHeader
                title={t('reports.title')}
                subtitle={t('reports.subtitle')}
                actions={<ExportButton label={t('reports.export')} filename="midad-sales-report.csv" columns={columns} rows={closed} />}
            />
            <div className="mb-4 flex flex-wrap items-center gap-3">
                <DateRangePicker id="report-range" label={t('reports.range')} placeholder={t('reports.pick')} value={range} onChange={setRange} />
            </div>
            {!board.data ? (
                <Skeleton className="h-28 rounded-2xl" />
            ) : (
                <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
                    <Reveal index={0}><Stat label={t('reports.won')} value={compactMoney(wonValue)} hint={`${number(won.length)} ${t('reports.wonCount')}`} /></Reveal>
                    <Reveal index={1}><Stat label={t('reports.lost')} value={number(closed.length - won.length)} /></Reveal>
                    <Reveal index={2}><Stat label={t('dash.winRate')} value={closed.length ? `${number(Math.round((won.length / closed.length) * 100))}%` : '—'} /></Reveal>
                    <Reveal index={3}><Stat label={t('reports.avg')} value={won.length ? compactMoney(Math.round(wonValue / won.length)) : '—'} /></Reveal>
                </div>
            )}
            <div className="mt-4">
                <DataTable columns={columns} page={board.data ? { data: closed, current_page: 1, last_page: 1, total: closed.length } : null} loading={!board.data} emptyText={t('reports.empty')} onPage={() => undefined} />
            </div>
        </>
    );
}

Reports.layout = withLayout;
