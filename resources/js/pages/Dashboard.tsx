import { Head, Link, usePage } from '@inertiajs/react';
import { motion } from 'motion/react';
import { ArrowUpRight } from 'lucide-react';
import { useMemo } from 'react';
import { ActivityRow, isOverdue } from '@/components/ActivityRow';
import { Badge, Card, CountUp, Empty, PageHeader, Reveal, Skeleton, stageColor, stageTone } from '@/components/ui';
import { Performance } from '@/components/Performance';
import { useToast } from '@/components/Toast';
import { api, useApi, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Activity, Column, Deal, Summary } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

function Kpi({
    label,
    children,
    sub,
    accent,
    index,
}: {
    label: string;
    children: React.ReactNode;
    sub?: string;
    accent?: boolean;
    index: number;
}) {
    return (
        <Reveal index={index}>
            <Card className={`relative h-full overflow-hidden p-5 ${accent ? 'border-ink bg-ink text-paper' : ''}`}>
                <p className={`text-[13px] font-medium ${accent ? 'text-paper/70' : 'text-muted'}`}>{label}</p>
                <p className="mt-3 whitespace-nowrap font-display text-[30px] leading-none tracking-tight md:text-[40px] [html[lang=ar]_&]:font-sans [html[lang=ar]_&]:text-[21px] [html[lang=ar]_&]:font-semibold md:[html[lang=ar]_&]:text-[32px]">
                    {children}
                </p>
                {sub && <p className={`mt-3 text-xs ${accent ? 'text-paper/70' : 'text-muted'}`}>{sub}</p>}
                {accent && <span className="absolute inset-x-0 bottom-0 h-1 bg-pencil" />}
            </Card>
        </Reveal>
    );
}

export default function Dashboard() {
    const { t, number, money, compactMoney, stage, relative } = useI18n();
    const toast = useToast();
    const { props } = usePage<{ user: { name: string } | null }>();
    const summary = useApi<{ data: Summary }>('/summary');
    const board = useApi<{ data: Column[] }>('/pipeline');
    const activities = useApi<Paginator<Activity>>('/activities?open=true');
    const deals = useApi<Paginator<Deal>>('/deals');
    const s = summary.data?.data;

    const columns = board.data?.data ?? [];
    const maxTotal = Math.max(1, ...columns.map((c) => c.total_cents));

    const open = useMemo(
        () =>
            [...(activities.data?.data ?? [])].sort((a, b) =>
                (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999'),
            ),
        [activities.data],
    );
    const overdueCount = open.filter(isOverdue).length;

    const complete = async (a: Activity) => {
        try {
            await api('POST', `/activities/${a.id}/completion`);
            activities.mutate((p) => ({ ...p, data: p.data.filter((x) => x.id !== a.id) }));
            void summary.reload();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };

    const firstName = props.user?.name.split(' ')[0] ?? '';

    return (
        <>
            <Head title={t('nav.dashboard')} />
            <PageHeader title={`${t('dash.greeting')}${firstName ? `، ${firstName}` : ''}`} subtitle={t('dash.subtitle')} />

            <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
                {!s ? (
                    Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[136px] rounded-2xl" />)
                ) : (
                    <>
                        <Kpi index={0} accent label={t('dash.openValue')} sub={`${number(s.open_deals)} ${t('dash.openDeals')}`}>
                            <CountUp value={s.open_value_cents} format={(n) => compactMoney(n)} />
                        </Kpi>
                        <Kpi index={1} label={t('dash.weighted')}>
                            <CountUp value={s.weighted_value_cents} format={(n) => compactMoney(n)} />
                        </Kpi>
                        <Kpi index={2} label={t('dash.wonValue')} sub={`${number(s.won_deals)} ${t('dash.wonDeals')}`}>
                            <CountUp value={s.won_value_cents} format={(n) => compactMoney(n)} />
                        </Kpi>
                        <Kpi index={3} label={t('dash.winRate')} sub={`${number(s.lost_deals)} ${t('dash.lostDeals')}`}>
                            <CountUp value={s.win_rate_percent} format={(n) => `${number(n)}%`} />
                        </Kpi>
                    </>
                )}
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
                <Reveal index={4}>
                    <Card className="h-full p-5 md:p-6">
                        <div className="flex items-baseline justify-between">
                            <div>
                                <h2 className="text-[15px] font-semibold">{t('dash.byStage')}</h2>
                                <p className="mt-0.5 text-xs text-muted">{t('dash.byStageHint')}</p>
                            </div>
                            <Link href="/pipeline" className="focus-ring inline-flex items-center gap-1 rounded text-[13px] font-medium text-muted hover:text-ink">
                                {t('nav.pipeline')} <ArrowUpRight size={14} className="rtl:-scale-x-100" />
                            </Link>
                        </div>
                        <div className="mt-6 space-y-4">
                            {!board.data && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-9" />)}
                            {columns.map((c, i) => (
                                <div key={c.id} className="grid grid-cols-[84px_1fr_auto] items-center gap-3 md:grid-cols-[110px_1fr_auto]">
                                    <span className="truncate text-[13px] font-medium">{stage(c.name)}</span>
                                    <div className="h-7 overflow-hidden rounded-md bg-ink/[0.05]">
                                        <motion.div
                                            className="h-full origin-[left_center] rounded-md rtl:origin-[right_center]"
                                            style={{ background: stageColor(c.kind, c.position), minWidth: c.total_cents ? 6 : 0 }}
                                            initial={{ width: 0 }}
                                            animate={{ width: `${(c.total_cents / maxTotal) * 100}%` }}
                                            transition={{ duration: 0.9, delay: 0.25 + i * 0.07, ease: [0.16, 1, 0.3, 1] }}
                                        />
                                    </div>
                                    <span className="min-w-[104px] whitespace-nowrap text-end text-[13px] tabular-nums text-muted">
                                        {compactMoney(c.total_cents)}
                                        <span className="ms-1 text-faint">· {number(c.deals_count)}</span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </Card>
                </Reveal>

                <Reveal index={5}>
                    <Card className="h-full p-5 md:p-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-[15px] font-semibold">{t('dash.attention')}</h2>
                            {s && s.overdue_activities > 0 && (
                                <Badge tone="clay">
                                    {number(s.overdue_activities)} {t('dash.overdue')}
                                </Badge>
                            )}
                        </div>
                        {activities.loading && !activities.data ? (
                            <div className="mt-4 space-y-3">
                                <Skeleton className="h-12" />
                                <Skeleton className="h-12" />
                            </div>
                        ) : open.length === 0 ? (
                            <Empty text={t('dash.nothingUpcoming')} />
                        ) : (
                            <div className="mt-2 divide-y divide-line">
                                {open.slice(0, 5).map((a) => (
                                    <ActivityRow key={a.id} activity={a} onToggle={complete} />
                                ))}
                            </div>
                        )}
                        {overdueCount === 0 && open.length > 0 && <p className="mt-3 text-xs text-moss">{t('dash.nothingOverdue')}</p>}
                        <Link href="/activities" className="focus-ring mt-3 inline-flex items-center gap-1 rounded text-[13px] font-medium text-muted hover:text-ink">
                            {t('dash.viewAll')} <ArrowUpRight size={14} className="rtl:-scale-x-100" />
                        </Link>
                    </Card>
                </Reveal>
            </div>

            <Performance columns={columns} index={6} />

            <Reveal index={8} className="mt-4">
                <Card className="overflow-hidden">
                    <div className="flex items-center justify-between px-5 pt-5 md:px-6">
                        <h2 className="text-[15px] font-semibold">{t('dash.recentDeals')}</h2>
                        <Link href="/deals" className="focus-ring inline-flex items-center gap-1 rounded text-[13px] font-medium text-muted hover:text-ink">
                            {t('dash.viewAll')} <ArrowUpRight size={14} className="rtl:-scale-x-100" />
                        </Link>
                    </div>
                    <ul className="mt-3 divide-y divide-line">
                        {(deals.data?.data ?? []).slice(0, 5).map((d) => (
                            <li key={d.id}>
                                <Link
                                    href={`/deals/${d.id}`}
                                    className="focus-ring flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-pencil/[0.09] md:px-6"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-[14.5px] font-medium">{d.title}</p>
                                        <p className="mt-0.5 truncate text-xs text-muted">
                                            {d.company?.name ?? '—'}
                                            {d.created_at && ` · ${relative(d.created_at)}`}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-3">
                                        {d.stage && <Badge tone={stageTone(d.stage.kind, d.stage.position)}>{stage(d.stage.name)}</Badge>}
                                        <span className="w-24 text-end text-sm font-medium tabular-nums">{money(d.amount_cents, d.currency)}</span>
                                    </div>
                                </Link>
                            </li>
                        ))}
                        {!deals.data && <li className="p-5"><Skeleton className="h-10" /></li>}
                    </ul>
                </Card>
            </Reveal>
        </>
    );
}

Dashboard.layout = withLayout;
