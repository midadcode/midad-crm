import { Head, Link } from '@inertiajs/react';
import { Mail, Phone } from 'lucide-react';
import { useState } from 'react';
import { Drawer } from '@/components/Drawer';
import { ActivityForm, ContactForm } from '@/components/forms';
import { CustomDetails, KeyFields, RelatedTabs } from '@/components/kit';
import { ActivityList, BackLink, DealRows, RecordActions, RecordSkeleton, useToggleActivity } from '@/components/RecordBits';
import { Avatar, Badge, Card } from '@/components/ui';
import { useApi, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { fullName, type Activity, type Contact, type Deal } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';
import { statusTone } from './Index';

export default function Show({ id }: { id: number }) {
    const { t, date } = useI18n();
    const contact = useApi<{ data: Contact }>(`/contacts/${id}`);
    const deals = useApi<Paginator<Deal>>(`/deals?contact_id=${id}`);
    const activities = useApi<Paginator<Activity>>(`/activities?contact_id=${id}`);
    const [editing, setEditing] = useState(false);
    const [logging, setLogging] = useState(false);
    const c = contact.data?.data;

    const toggle = useToggleActivity(activities.reload);

    if (!c) {
        return <RecordSkeleton />;
    }

    return (
        <>
            <Head title={fullName(c)} />
            <BackLink href="/contacts" label={t('nav.contacts')} />
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                    <Avatar name={fullName(c)} size={60} />
                    <div>
                        <h1 className="text-[26px] font-semibold leading-tight tracking-tight md:text-[32px]">{fullName(c)}</h1>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-sm text-muted">
                            <Badge tone={statusTone[c.status]}>{t(`status.${c.status}`)}</Badge>
                            {c.job_title}
                            {c.company && (
                                <Link href={`/companies/${c.company.id}`} className="focus-ring rounded underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                                    {c.company.name}
                                </Link>
                            )}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <RecordActions onEdit={() => setEditing(true)} endpoint="/contacts" id={c.id} confirmText={t('contacts.deleteConfirm')} backTo="/contacts" />
                </div>
            </div>

            <Card className="mb-4 p-5 md:p-6">
                <KeyFields
                    items={[
                        { label: t('contacts.email'), value: <a href={`mailto:${c.email}`} dir="ltr" className="focus-ring inline-flex items-center gap-2 rounded hover:underline"><Mail size={14} className="text-muted" />{c.email}</a> },
                        { label: t('contacts.phone'), value: c.phone ? <a href={`tel:${c.phone}`} dir="ltr" className="focus-ring inline-flex items-center gap-2 rounded hover:underline"><Phone size={14} className="text-muted" />{c.phone}</a> : '-' },
                        { label: t('contacts.leadSource'), value: c.lead_source || '-' },
                        { label: t('common.created'), value: date(c.created_at) },
                    ]}
                />
                <CustomDetails endpoint="/contacts" record={c} />
                {c.notes && <p className="mt-6 whitespace-pre-wrap border-t border-line pt-4 text-sm leading-relaxed">{c.notes}</p>}
            </Card>

            <Card className="p-5 md:p-6">
                <RelatedTabs
                    label={fullName(c)}
                    tabs={[
                        {
                            value: 'activity',
                            label: t('nav.activities'),
                            count: activities.data?.total,
                            content: <ActivityList items={activities.data?.data ?? []} onToggle={toggle} onLog={() => setLogging(true)} />,
                        },
                        { value: 'deals', label: t('nav.deals'), count: deals.data?.total, content: <DealRows deals={deals.data?.data ?? []} /> },
                    ]}
                />
            </Card>

            <Drawer open={editing} title={t('contacts.edit')} onClose={() => setEditing(false)}>
                <ContactForm
                    record={c as unknown as Record<string, unknown>}
                    onCancel={() => setEditing(false)}
                    onDone={() => {
                        setEditing(false);
                        void contact.reload();
                    }}
                />
            </Drawer>
            <Drawer open={logging} title={t('activities.new')} onClose={() => setLogging(false)}>
                {logging && (
                    <ActivityForm
                        initial={{ contact_id: c.id, company_id: c.company_id }}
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
