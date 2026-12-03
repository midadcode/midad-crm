import { Head, router } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable, SearchBox, Segmented, type Column } from '@/components/DataTable';
import { Drawer } from '@/components/Drawer';
import { DealForm } from '@/components/forms';
import { Badge, Button, PageHeader, stageTone } from '@/components/ui';
import { qs, useApi, useDebounced, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Deal } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

type Status = '' | 'open' | 'won' | 'lost';

export default function Index() {
    const { t, money, stage, date } = useI18n();
    const [q, setQ] = useState('');
    const [status, setStatus] = useState<Status>('');
    const [page, setPage] = useState(1);
    const [creating, setCreating] = useState(false);
    const debounced = useDebounced(q);
    const { data, loading, reload } = useApi<Paginator<Deal>>(`/deals${qs({ q: debounced, status, page: page > 1 ? page : null })}`);

    const columns: Column<Deal>[] = [
        {
            header: t('deals.title.field'),
            cell: (d) => (
                <div>
                    <p className="font-medium">{d.title}</p>
                    <p className="mt-0.5 text-xs text-muted md:hidden">{d.company?.name ?? '—'}</p>
                </div>
            ),
        },
        { header: t('deals.company'), desktopOnly: true, cell: (d) => d.company?.name ?? <span className="text-faint">—</span> },
        {
            header: t('deals.stage'),
            cell: (d) => d.stage && <Badge tone={stageTone(d.stage.kind, d.stage.position)}>{stage(d.stage.name)}</Badge>,
        },
        { header: t('deals.expectedClose'), desktopOnly: true, cell: (d) => (d.expected_close_on ? date(d.expected_close_on) : <span className="text-faint">—</span>) },
        { header: t('deals.amount'), align: 'end', cell: (d) => <span className="font-medium tabular-nums">{money(d.amount_cents, d.currency)}</span> },
    ];

    return (
        <>
            <Head title={t('nav.deals')} />
            <PageHeader
                title={t('deals.title')}
                subtitle={t('deals.subtitle')}
                actions={
                    <Button onClick={() => setCreating(true)}>
                        <Plus size={16} />
                        {t('deals.new')}
                    </Button>
                }
            />
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <Segmented
                    id="deal-status"
                    value={status}
                    onChange={(v) => {
                        setStatus(v);
                        setPage(1);
                    }}
                    options={[
                        { value: '', label: t('deals.all') },
                        { value: 'open', label: t('deals.open') },
                        { value: 'won', label: t('deals.won') },
                        { value: 'lost', label: t('deals.lost') },
                    ]}
                />
                <SearchBox
                    value={q}
                    onChange={(v) => {
                        setQ(v);
                        setPage(1);
                    }}
                    placeholder={t('deals.search')}
                />
            </div>
            <DataTable
                columns={columns}
                page={data}
                loading={loading}
                href={(d) => `/deals/${d.id}`}
                onPage={setPage}
                emptyText={t('common.noRecords')}
                emptyAction={<Button onClick={() => setCreating(true)}>{t('deals.new')}</Button>}
            />
            <Drawer open={creating} title={t('deals.new')} onClose={() => setCreating(false)}>
                <DealForm
                    onCancel={() => setCreating(false)}
                    onDone={(saved) => {
                        setCreating(false);
                        void reload();
                        router.visit(`/deals/${saved.id}`);
                    }}
                />
            </Drawer>
        </>
    );
}

Index.layout = withLayout;
