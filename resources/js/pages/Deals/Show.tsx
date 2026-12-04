import { Head, Link } from '@inertiajs/react';
import { useState } from 'react';
import { Drawer } from '@/components/Drawer';
import { ActivityForm, DealForm } from '@/components/forms';
import { CustomDetails, KeyFields, StageBar } from '@/components/kit';
import { ActivityList, BackLink, RecordActions, RecordSkeleton, useToggleActivity } from '@/components/RecordBits';
import { useToast } from '@/components/Toast';
import { Badge, Card, stageTone } from '@/components/ui';
import { ApiError, api, useApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { fullName, type Deal, type Stage } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

export default function Show({ id }: { id: number }) {
    const { t, money, date, stage } = useI18n();
    const toast = useToast();
    const deal = useApi<{ data: Deal }>(`/deals/${id}`);
    const stages = useApi<{ data: Stage[] }>('/pipeline-stages');
    const [editing, setEditing] = useState(false);
    const [logging, setLogging] = useState(false);

    const d = deal.data?.data;
    const list = stages.data?.data ?? [];

    const move = async (id: string) => {
        const target = list.find((s) => String(s.id) === id);
        if (!d || !target || target.id === d.pipeline_stage_id) return;
        try {
            await api('PUT', `/deals/${d.id}/stage`, { pipeline_stage_id: target.id });
            toast(`${t('pipeline.moved')} ${stage(target.name)}`);
            await deal.reload();
        } catch (error) {
            if (!(error instanceof ApiError) || error.status !== 401) toast(t('pipeline.moveFailed'), 'bad');
        }
    };

    const toggle = useToggleActivity(deal.reload);

    if (!d) {
        return <RecordSkeleton />;
    }

    const timeline = [...(d.activities ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));

    return (
        <>
            <Head title={d.title} />
            <BackLink href="/deals" label={t('nav.deals')} />
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-[26px] font-semibold leading-tight tracking-tight md:text-[32px]">{d.title}</h1>
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                        {d.stage && <Badge tone={stageTone(d.stage.kind, d.stage.position)}>{stage(d.stage.name)}</Badge>}
                        {d.company && (
                            <Link href={`/companies/${d.company.id}`} className="focus-ring rounded underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                                {d.company.name}
                            </Link>
                        )}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <RecordActions onEdit={() => setEditing(true)} endpoint="/deals" id={d.id} confirmText={t('deals.deleteConfirm')} backTo="/deals" />
                </div>
            </div>

            <Card className="mb-4 p-4 md:p-5">
                <StageBar
                    label={t('deals.stage')}
                    stages={list.map((s) => ({ id: String(s.id), label: stage(s.name) }))}
                    current={String(d.pipeline_stage_id)}
                    onChange={move}
                />
            </Card>

            <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
                <Card className="p-5 md:p-6">
                    <p className="font-display text-[40px] leading-none tracking-tight tabular-nums [html[lang=ar]_&]:font-sans [html[lang=ar]_&]:text-[32px] [html[lang=ar]_&]:font-semibold">
                        {money(d.amount_cents, d.currency)}
                    </p>
                    <div className="mt-6">
                        <KeyFields
                            items={[
                                { label: t('deals.contact'), value: d.contact ? <Link href={`/contacts/${d.contact.id}`} className="focus-ring rounded underline decoration-line-strong underline-offset-2 hover:decoration-ink">{fullName(d.contact)}</Link> : '-' },
                                { label: t('deals.expectedClose'), value: d.expected_close_on ? date(d.expected_close_on) : '-' },
                                { label: t('deals.closedOn'), value: d.closed_at ? date(d.closed_at) : '-' },
                                { label: t('common.created'), value: date(d.created_at) },
                                ...(d.stage ? [{ label: t('common.probability'), value: `${d.stage.probability}%` }] : []),
                            ]}
                        />
                    </div>
                    <CustomDetails endpoint="/deals" record={d} />
                    {d.notes && (
                        <div className="mt-6 border-t border-line pt-4">
                            <p className="text-xs text-muted">{t('deals.notes')}</p>
                            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{d.notes}</p>
                        </div>
                    )}
                </Card>

                <Card className="p-5 md:p-6">
                    <h2 className="mb-3 text-[15px] font-semibold">{t('deals.timeline')}</h2>
                    <ActivityList items={timeline} onToggle={toggle} onLog={() => setLogging(true)} linked={false} />
                </Card>
            </div>

            <Drawer open={editing} title={t('deals.edit')} onClose={() => setEditing(false)}>
                <DealForm
                    record={d as unknown as Record<string, unknown>}
                    onCancel={() => setEditing(false)}
                    onDone={() => {
                        setEditing(false);
                        void deal.reload();
                    }}
                />
            </Drawer>
            <Drawer open={logging} title={t('activities.new')} onClose={() => setLogging(false)}>
                {logging && (
                    <ActivityForm
                        initial={{ deal_id: d.id, contact_id: d.contact_id, company_id: d.company_id }}
                        onCancel={() => setLogging(false)}
                        onDone={() => {
                            setLogging(false);
                            void deal.reload();
                        }}
                    />
                )}
            </Drawer>
        </>
    );
}

Show.layout = withLayout;
