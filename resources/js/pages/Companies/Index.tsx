import { Head, router, usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable, SearchBox, type Column } from '@/components/DataTable';
import { CsvTools } from '@/components/CsvTools';
import { OwnerFilter } from '@/components/UserSelect';
import { Drawer } from '@/components/Drawer';
import { CompanyForm } from '@/components/forms';
import { Avatar, Button, PageHeader } from '@/components/ui';
import { qs, useApi, useDebounced, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Company } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

export default function Index() {
    const { t, number } = useI18n();
    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const [owner, setOwner] = useState('');
    const role = (usePage().props as { user?: { role?: string } }).user?.role;
    const [creating, setCreating] = useState(false);
    const debounced = useDebounced(q);
    const { data, loading, reload } = useApi<Paginator<Company>>(`/companies${qs({ q: debounced, owner_id: owner, page: page > 1 ? page : null })}`);

    const columns: Column<Company>[] = [
        {
            header: t('companies.name'),
            cell: (c) => (
                <div className="flex items-center gap-3">
                    <Avatar name={c.name} />
                    <div className="min-w-0">
                        <p className="font-medium">{c.name}</p>
                        {c.domain && (
                            <p className="mt-0.5 truncate text-xs text-muted" dir="ltr">
                                {c.domain}
                            </p>
                        )}
                    </div>
                </div>
            ),
        },
        { header: t('companies.industry'), desktopOnly: true, cell: (c) => c.industry ?? <span className="text-faint">—</span> },
        { header: t('companies.city'), desktopOnly: true, cell: (c) => c.city ?? <span className="text-faint">—</span> },
        {
            header: t('companies.employees'),
            align: 'end',
            cell: (c) => (c.employees ? <span className="tabular-nums">{number(c.employees)}</span> : <span className="text-faint">—</span>),
        },
    ];

    return (
        <>
            <Head title={t('nav.companies')} />
            <PageHeader
                title={t('companies.title')}
                subtitle={t('companies.subtitle')}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                    <CsvTools kind="companies" canImport={role !== 'viewer'} onImported={() => void reload()} />
                    <Button onClick={() => setCreating(true)}>
                        <Plus size={16} />
                        {t('companies.new')}
                    </Button>
                    </div>
                }
            />
            <div className="mb-4 flex justify-end">
                <div className="flex flex-wrap items-center gap-2">
                    <OwnerFilter
                        value={owner}
                        onChange={(v) => {
                            setOwner(v);
                            setPage(1);
                        }}
                    />
                    <SearchBox
                    value={q}
                    onChange={(v) => {
                        setQ(v);
                        setPage(1);
                    }}
                    placeholder={t('companies.search')}
                    />
                </div>
            </div>
            <DataTable
                columns={columns}
                page={data}
                loading={loading}
                href={(c) => `/companies/${c.id}`}
                onPage={setPage}
                emptyText={t('common.noRecords')}
                emptyAction={<Button onClick={() => setCreating(true)}>{t('companies.new')}</Button>}
            />
            <Drawer open={creating} title={t('companies.new')} onClose={() => setCreating(false)}>
                <CompanyForm
                    onCancel={() => setCreating(false)}
                    onDone={(saved) => {
                        setCreating(false);
                        void reload();
                        router.visit(`/companies/${saved.id}`);
                    }}
                />
            </Drawer>
        </>
    );
}

Index.layout = withLayout;
