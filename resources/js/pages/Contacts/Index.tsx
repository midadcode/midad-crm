import { Head, router, usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable, SearchBox, Segmented, type Column } from '@/components/DataTable';
import { CsvTools } from '@/components/CsvTools';
import { OwnerFilter } from '@/components/UserSelect';
import { Drawer } from '@/components/Drawer';
import { ContactForm } from '@/components/forms';
import { Avatar, Badge, Button, PageHeader } from '@/components/ui';
import { qs, useApi, useDebounced, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { fullName, type Contact } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

export const statusTone = { lead: 'slate', prospect: 'ochre', customer: 'moss', churned: 'neutral' } as const;

type Status = '' | Contact['status'];

export default function Index() {
    const { t } = useI18n();
    const [q, setQ] = useState('');
    const [status, setStatus] = useState<Status>('');
    const [page, setPage] = useState(1);
    const [owner, setOwner] = useState('');
    const role = (usePage().props as { user?: { role?: string } }).user?.role;
    const [creating, setCreating] = useState(false);
    const debounced = useDebounced(q);
    const { data, loading, reload } = useApi<Paginator<Contact>>(`/contacts${qs({ q: debounced, owner_id: owner, status, page: page > 1 ? page : null })}`);

    const columns: Column<Contact>[] = [
        {
            header: t('contacts.title'),
            cell: (c) => (
                <div className="flex items-center gap-3">
                    <Avatar name={fullName(c)} />
                    <div className="min-w-0">
                        <p className="font-medium">{fullName(c)}</p>
                        <p className="mt-0.5 truncate text-xs text-muted" dir="ltr">
                            {c.email}
                        </p>
                    </div>
                </div>
            ),
        },
        { header: t('contacts.company'), desktopOnly: true, cell: (c) => c.company?.name ?? <span className="text-faint">—</span> },
        { header: t('common.owner'), desktopOnly: true, cell: (c) => c.owner?.name ?? <span className="text-faint">—</span> },
        { header: t('contacts.jobTitle'), desktopOnly: true, cell: (c) => c.job_title ?? <span className="text-faint">—</span> },
        { header: t('contacts.status'), align: 'end', cell: (c) => <Badge tone={statusTone[c.status]}>{t(`status.${c.status}`)}</Badge> },
    ];

    return (
        <>
            <Head title={t('nav.contacts')} />
            <PageHeader
                title={t('contacts.title')}
                subtitle={t('contacts.subtitle')}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                    <CsvTools kind="contacts" canImport={role !== 'viewer'} onImported={() => void reload()} />
                    <Button onClick={() => setCreating(true)}>
                        <Plus size={16} />
                        {t('contacts.new')}
                    </Button>
                    </div>
                }
            />
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <Segmented
                    id="contact-status"
                    value={status}
                    onChange={(v) => {
                        setStatus(v);
                        setPage(1);
                    }}
                    options={[
                        { value: '', label: t('deals.all') },
                        { value: 'lead', label: t('status.lead') },
                        { value: 'prospect', label: t('status.prospect') },
                        { value: 'customer', label: t('status.customer') },
                        { value: 'churned', label: t('status.churned') },
                    ]}
                />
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
                    placeholder={t('contacts.search')}
                    />
                </div>
            </div>
            <DataTable
                columns={columns}
                page={data}
                loading={loading}
                href={(c) => `/contacts/${c.id}`}
                onPage={setPage}
                emptyText={t('common.noRecords')}
                emptyAction={<Button onClick={() => setCreating(true)}>{t('contacts.new')}</Button>}
            />
            <Drawer open={creating} title={t('contacts.new')} onClose={() => setCreating(false)}>
                <ContactForm
                    onCancel={() => setCreating(false)}
                    onDone={(saved) => {
                        setCreating(false);
                        void reload();
                        router.visit(`/contacts/${saved.id}`);
                    }}
                />
            </Drawer>
        </>
    );
}

Index.layout = withLayout;
