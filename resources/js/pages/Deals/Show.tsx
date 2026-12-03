import { Head, Link } from '@inertiajs/react';
import { motion } from 'motion/react';
import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { ActivityRow } from '@/components/ActivityRow';
import { Drawer } from '@/components/Drawer';
import { ActivityForm, DealForm } from '@/components/forms';
import { BackLink, Field, RecordActions } from '@/components/RecordBits';
import { useToast } from '@/components/Toast';
import { Badge, Button, Card, Empty, Skeleton, cx, stageColor, stageTone } from '@/components/ui';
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
    const [logging, setLogging] = useState<'new' | null>(null);
    const [moving, setMoving] = useState<number | null>(null);

    const d = deal.data?.data;
    const list = stages.data?.data ?? [];
    const currentIndex = list.findIndex((s) => s.id === d?.pipeline_stage_id);

    const move = async (target: Stage) => {
        if (!d || target.id === d.pipeline_stage_id) return;
        setMoving(target.id);
        try {
            await api('PUT', `/deals/${d.id}/stage`, { pipeline_stage_id: target.id });
            toast(`${t('pipeline.moved')} ${stage(target.name)}`);
            await deal.reload();
        } catch (error) {
            if (!(error instanceof ApiError) || error.status !== 401) toast(t('pipeline.moveFailed'), 'bad');
        } finally {
            setMoving(null);
        }
    };

    const toggle = async (a: { id: number; completed_at: string | null }) => {
        try {
            await api(a.completed_at ? 'DELETE' : 'POST', `/activities/${a.id}/completion`);
            await deal.reload();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };

    if (!d) {
        return (
            <>
                <Head title={t('nav.deals')} />
                <Skeleton className="mb-6 h-10 w-72" />
                <Skeleton className="h-64 rounded-2xl" />
            </>
        );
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

            {/* stage stepper */}
            <Card className="mb-4 p-4 md:p-5">
                <ol className="scroll-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                    {list.map((s, i) => {
                        const active = s.id === d.pipeline_stage_id;
                        const passed = currentIndex >= 0 && i < currentIndex && s.kind === 'open';
                        return (
                            <li key={s.id} className="min-w-[104px] flex-1">
                                <button
                                    onClick={() => move(s)}
                                    disabled={moving !== null}
                                    className={cx(
                                        'focus-ring relative flex h-11 w-full items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-medium transition-colors',
                                        active ? 'text-white' : passed ? 'bg-ink/[0.07] text-ink' : 'bg-ink/[0.035] text-muted hover:bg-ink/[0.08] hover:text-ink',
                                    )}
                                >
                                    {active && (
                                        <motion.span
                                            layoutId="deal-stage"
                                            className="absolute inset-0 rounded-lg"
                                            style={{ background: stageColor(s.kind, s.position) }}
                                            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                                        />
                                    )}
                                    <span className="relative flex items-center gap-1.5">
                                        {passed && <Check size={13} strokeWidth={3} />}
                                        {stage(s.name)}
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ol>
            </Card>

            <div className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
                <Card className="p-5 md:p-6">
                    <p className="font-display text-[40px] leading-none tracking-tight tabular-nums [html[lang=ar]_&]:font-sans [html[lang=ar]_&]:text-[32px] [html[lang=ar]_&]:font-semibold">
                        {money(d.amount_cents, d.currency)}
                    </p>
                    <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5">
                        <Field label={t('deals.contact')}>
                            {d.contact && (
                                <Link href={`/contacts/${d.contact.id}`} className="focus-ring rounded underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                                    {fullName(d.contact)}
                                </Link>
                            )}
                        </Field>
                        <Field label={t('deals.expectedClose')}>{d.expected_close_on ? date(d.expected_close_on) : null}</Field>
                        <Field label={t('deals.closedOn')}>{d.closed_at ? date(d.closed_at) : null}</Field>
                        <Field label={t('common.created')}>{date(d.created_at)}</Field>
                        {d.stage && <Field label={t('common.probability')}>{d.stage.probability}%</Field>}
                    </dl>
                    {d.notes && (
                        <div className="mt-6 border-t border-line pt-4">
                            <p className="text-xs text-muted">{t('deals.notes')}</p>
                            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed">{d.notes}</p>
                        </div>
                    )}
                </Card>

                <Card className="p-5 md:p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-[15px] font-semibold">{t('deals.timeline')}</h2>
                        <Button size="sm" variant="soft" onClick={() => setLogging('new')}>
                            <Plus size={14} />
                            {t('activities.new')}
                        </Button>
                    </div>
                    {timeline.length === 0 ? (
                        <Empty text={t('deals.noTimeline')} />
                    ) : (
                        <div className="relative mt-2">
                            <div className="divide-y divide-line">
                                {timeline.map((a) => (
                                    <ActivityRow key={a.id} activity={a} onToggle={toggle} linked={false} />
                                ))}
                            </div>
                        </div>
                    )}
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
            <Drawer open={logging !== null} title={t('activities.new')} onClose={() => setLogging(null)}>
                {logging && (
                    <ActivityForm
                        initial={{ deal_id: d.id, contact_id: d.contact_id, company_id: d.company_id }}
                        onCancel={() => setLogging(null)}
                        onDone={() => {
                            setLogging(null);
                            void deal.reload();
                        }}
                    />
                )}
            </Drawer>
        </>
    );
}

Show.layout = withLayout;
