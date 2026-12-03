import { Head, Link } from '@inertiajs/react';
import { Globe, Phone, Plus } from 'lucide-react';
import { useState } from 'react';
import { ActivityRow } from '@/components/ActivityRow';
import { Drawer } from '@/components/Drawer';
import { ActivityForm, CompanyForm } from '@/components/forms';
import { EmptyState, KeyFields, RelatedTabs } from '@/components/kit';
import { BackLink, RecordActions } from '@/components/RecordBits';
import { useToast } from '@/components/Toast';
import { Avatar, Badge, Button, Card, Skeleton, stageTone } from '@/components/ui';
import { api, useApi, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { fullName, type Activity, type Company, type Deal } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';
import { statusTone } from '../Contacts/Index';

export default function Show({ id }: { id: number }) {
    const { t, money, number, stage } = useI18n();
    const toast = useToast();
    const company = useApi<{ data: Company }>(`/companies/${id}`);
    const activities = useApi<Paginator<Activity>>(`/activities?company_id=${id}`);
    const [editing, setEditing] = useState(false);
    const [logging, setLogging] = useState(false);
    const c = company.data?.data;

    const toggle = async (a: Activity) => {
        try {
            await api(a.completed_at ? 'DELETE' : 'POST', `/activities/${a.id}/completion`);
            await activities.reload();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };

    if (!c) {
        return (
            <>
                <Skeleton className="mb-6 h-10 w-72" />
                <Skeleton className="h-64 rounded-2xl" />
            </>
        );
    }

    const people = c.contacts ?? [];
    const deals: Deal[] = c.deals ?? [];

    return (
        <>
            <Head title={c.name} />
            <BackLink href="/companies" label={t('nav.companies')} />
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Avatar name={c.name} size={60} />
                    <div>
                        <h1 className="text-[26px] font-semibold leading-tight tracking-tight md:text-[32px]">{c.name}</h1>
                        <p className="mt-1.5 text-sm text-muted">{[c.industry, c.city, c.country].filter(Boolean).join(' · ')}</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <RecordActions onEdit={() => setEditing(true)} endpoint="/companies" id={c.id} confirmText={t('companies.deleteConfirm')} backTo="/companies" />
                </div>
            </div>

            <Card className="mb-4 p-5 md:p-6">
                <KeyFields
                    items={[
                        { label: t('companies.domain'), value: c.domain ? <span dir="ltr" className="inline-flex items-center gap-2"><Globe size={14} className="text-muted" />{c.domain}</span> : '-' },
                        { label: t('companies.phone'), value: c.phone ? <a href={`tel:${c.phone}`} dir="ltr" className="focus-ring inline-flex items-center gap-2 rounded hover:underline"><Phone size={14} className="text-muted" />{c.phone}</a> : '-' },
                        { label: t('companies.employees'), value: c.employees ? number(c.employees) : '-' },
                    ]}
                />
                {c.notes && <p className="mt-6 whitespace-pre-wrap border-t border-line pt-4 text-sm leading-relaxed">{c.notes}</p>}
            </Card>

            <Card className="p-5 md:p-6">
                <RelatedTabs
                    label={c.name}
                    tabs={[
                        {
                            value: 'activity',
                            label: t('nav.activities'),
                            count: activities.data?.total,
                            content: (
                                <>
                                    <div className="mb-3 flex justify-end">
                                        <Button size="sm" variant="soft" onClick={() => setLogging(true)}>
                                            <Plus size={14} />
                                            {t('activities.new')}
                                        </Button>
                                    </div>
                                    {activities.data && activities.data.data.length === 0 ? (
                                        <EmptyState title={t('deals.noTimeline')} />
                                    ) : (
                                        <div className="divide-y divide-line">
                                            {(activities.data?.data ?? []).map((a) => (
                                                <ActivityRow key={a.id} activity={a} onToggle={toggle} />
                                            ))}
                                        </div>
                                    )}
                                </>
                            ),
                        },
                        {
                            value: 'deals',
                            label: t('companies.deals'),
                            count: deals.length,
                            content:
                                deals.length === 0 ? (
                                    <EmptyState title={t('common.noRecords')} />
                                ) : (
                                    <ul className="divide-y divide-line">
                                        {deals.map((d) => (
                                            <li key={d.id}>
                                                <Link href={`/deals/${d.id}`} className="focus-ring flex items-center justify-between gap-3 py-3">
                                                    <span className="min-w-0 truncate text-sm font-medium">{d.title}</span>
                                                    <span className="flex shrink-0 items-center gap-2.5">
                                                        {d.stage && <Badge tone={stageTone(d.stage.kind, d.stage.position)}>{stage(d.stage.name)}</Badge>}
                                                        <span className="text-sm tabular-nums">{money(d.amount_cents, d.currency)}</span>
                                                    </span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                ),
                        },
                        {
                            value: 'people',
                            label: t('companies.people'),
                            count: people.length,
                            content:
                                people.length === 0 ? (
                                    <EmptyState title={t('common.noRecords')} />
                                ) : (
                                    <ul className="divide-y divide-line">
                                        {people.map((p) => (
                                            <li key={p.id}>
                                                <Link href={`/contacts/${p.id}`} className="focus-ring flex items-center justify-between gap-3 py-3">
                                                    <span className="flex min-w-0 items-center gap-3">
                                                        <Avatar name={fullName(p)} size={32} />
                                                        <span className="min-w-0">
                                                            <span className="block truncate text-sm font-medium">{fullName(p)}</span>
                                                            <span className="block truncate text-xs text-muted">{p.job_title}</span>
                                                        </span>
                                                    </span>
                                                    <Badge tone={statusTone[p.status]}>{t(`status.${p.status}`)}</Badge>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                ),
                        },
                    ]}
                />
            </Card>

            <Drawer open={editing} title={t('companies.edit')} onClose={() => setEditing(false)}>
                <CompanyForm
                    record={c as unknown as Record<string, unknown>}
                    onCancel={() => setEditing(false)}
                    onDone={() => {
                        setEditing(false);
                        void company.reload();
                    }}
                />
            </Drawer>
            <Drawer open={logging} title={t('activities.new')} onClose={() => setLogging(false)}>
                {logging && (
                    <ActivityForm
                        initial={{ company_id: c.id }}
                        onCancel={() => setLogging(false)}
                        onDone={() => {
                            setLogging(false);
                            void activities.reload();
                        }}
                    />
                )}
            </Drawer>
        </>
    );
}

Show.layout = withLayout;
