import { Head, Link } from '@inertiajs/react';
import { Mail, Phone, Plus } from 'lucide-react';
import { useState } from 'react';
import { ActivityRow } from '@/components/ActivityRow';
import { Drawer } from '@/components/Drawer';
import { ActivityForm, ContactForm } from '@/components/forms';
import { BackLink, Field, RecordActions } from '@/components/RecordBits';
import { useToast } from '@/components/Toast';
import { Avatar, Badge, Button, Card, Empty, Skeleton, stageTone } from '@/components/ui';
import { api, useApi, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { fullName, type Activity, type Contact, type Deal } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';
import { statusTone } from './Index';

export default function Show({ id }: { id: number }) {
    const { t, money, date, stage } = useI18n();
    const toast = useToast();
    const contact = useApi<{ data: Contact }>(`/contacts/${id}`);
    const deals = useApi<Paginator<Deal>>(`/deals?contact_id=${id}`);
    const activities = useApi<Paginator<Activity>>(`/activities?contact_id=${id}`);
    const [editing, setEditing] = useState(false);
    const [logging, setLogging] = useState(false);
    const c = contact.data?.data;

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

            <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
                <div className="space-y-4">
                    <Card className="p-5 md:p-6">
                        <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                            <Field label={t('contacts.email')}>
                                <a href={`mailto:${c.email}`} dir="ltr" className="focus-ring inline-flex items-center gap-2 rounded hover:underline">
                                    <Mail size={14} className="text-muted" />
                                    {c.email}
                                </a>
                            </Field>
                            <Field label={t('contacts.phone')}>
                                {c.phone && (
                                    <a href={`tel:${c.phone}`} dir="ltr" className="focus-ring inline-flex items-center gap-2 rounded hover:underline">
                                        <Phone size={14} className="text-muted" />
                                        {c.phone}
                                    </a>
                                )}
                            </Field>
                            <Field label={t('contacts.leadSource')}>{c.lead_source}</Field>
                            <Field label={t('common.created')}>{date(c.created_at)}</Field>
                        </dl>
                        {c.notes && <p className="mt-6 whitespace-pre-wrap border-t border-line pt-4 text-sm leading-relaxed">{c.notes}</p>}
                    </Card>
                    <Card className="p-5 md:p-6">
                        <h2 className="text-[15px] font-semibold">{t('nav.deals')}</h2>
                        {deals.data && deals.data.data.length === 0 ? (
                            <Empty text={t('common.noRecords')} />
                        ) : (
                            <ul className="mt-3 divide-y divide-line">
                                {(deals.data?.data ?? []).map((d) => (
                                    <li key={d.id}>
                                        <Link href={`/deals/${d.id}`} className="focus-ring flex items-center justify-between gap-3 py-3 hover:text-ink">
                                            <span className="min-w-0 truncate text-sm font-medium">{d.title}</span>
                                            <span className="flex shrink-0 items-center gap-2.5">
                                                {d.stage && <Badge tone={stageTone(d.stage.kind, d.stage.position)}>{stage(d.stage.name)}</Badge>}
                                                <span className="text-sm tabular-nums">{money(d.amount_cents, d.currency)}</span>
                                            </span>
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                </div>
                <Card className="p-5 md:p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-[15px] font-semibold">{t('nav.activities')}</h2>
                        <Button size="sm" variant="soft" onClick={() => setLogging(true)}>
                            <Plus size={14} />
                            {t('activities.new')}
                        </Button>
                    </div>
                    {activities.data && activities.data.data.length === 0 ? (
                        <Empty text={t('deals.noTimeline')} />
                    ) : (
                        <div className="mt-2 divide-y divide-line">
                            {(activities.data?.data ?? []).map((a) => (
                                <ActivityRow key={a.id} activity={a} onToggle={toggle} />
                            ))}
                        </div>
                    )}
                </Card>
            </div>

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
