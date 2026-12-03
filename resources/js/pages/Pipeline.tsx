import { Head, Link } from '@inertiajs/react';
import {
    DndContext,
    DragOverlay,
    pointerWithin,
    rectIntersection,
    KeyboardSensor,
    MouseSensor,
    TouchSensor,
    useDraggable,
    useDroppable,
    useSensor,
    useSensors,
    type DragEndEvent,
    type DragStartEvent,
} from '@dnd-kit/core';
import { AnimatePresence, motion } from 'motion/react';
import { GripVertical, MoveRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, PageHeader, Skeleton, stageColor, cx } from '@/components/ui';
import { Drawer } from '@/components/Drawer';
import { DealForm } from '@/components/forms';
import { useToast } from '@/components/Toast';
import { ApiError, api, useApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Column, Deal } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

function DealCard({
    deal,
    columns,
    onMove,
    overlay = false,
}: {
    deal: Deal;
    columns: Column[];
    onMove?: (deal: Deal, stageId: number) => void;
    overlay?: boolean;
}) {
    const { money, stage, t, date } = useI18n();
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: deal.id, data: { deal } });
    const [menu, setMenu] = useState(false);

    return (
        <motion.div
            ref={overlay ? undefined : setNodeRef}
            layout={!overlay}
            layoutId={overlay ? undefined : `deal-${deal.id}`}
            initial={false}
            transition={{ type: 'spring', stiffness: 520, damping: 42 }}
            className={cx(
                'group relative rounded-xl border bg-card p-3.5 text-start',
                overlay
                    ? 'rotate-[2.5deg] cursor-grabbing border-ink shadow-[0_22px_40px_-12px_rgb(0_0_0/0.4)]'
                    : 'border-line transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-[0_6px_18px_-10px_rgb(0_0_0/0.25)]',
                isDragging && 'opacity-30',
            )}
        >
            <div className="flex items-start gap-2">
                <button
                    {...listeners}
                    {...attributes}
                    aria-label={deal.title}
                    className="focus-ring -ms-1 mt-0.5 shrink-0 cursor-grab touch-none rounded p-0.5 text-faint transition hover:text-ink active:cursor-grabbing"
                >
                    <GripVertical size={16} />
                </button>
                <div className="min-w-0 flex-1">
                    <Link href={`/deals/${deal.id}`} className="focus-ring block rounded text-[14px] font-medium leading-snug hover:underline">
                        {deal.title}
                    </Link>
                    <p className="mt-1 truncate text-xs text-muted">{deal.company?.name ?? deal.contact?.first_name ?? '—'}</p>
                </div>
            </div>
            <div className="mt-3 flex items-end justify-between ps-6">
                <span className="text-[15px] font-semibold tabular-nums">{money(deal.amount_cents, deal.currency)}</span>
                {deal.expected_close_on && <span className="text-[11px] text-faint">{date(deal.expected_close_on)}</span>}
            </div>
            {onMove && (
                <div className="absolute end-2 top-2">
                    <button
                        onClick={() => setMenu((m) => !m)}
                        aria-label={t('pipeline.moveTo')}
                        className="focus-ring grid size-7 place-items-center rounded-md text-faint opacity-100 transition hover:bg-ink/[0.07] hover:text-ink md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                    >
                        <MoveRight size={14} className="rtl:-scale-x-100" />
                    </button>
                    <AnimatePresence>
                        {menu && (
                            <>
                                <div className="fixed inset-0 z-20" onClick={() => setMenu(false)} />
                                <motion.ul
                                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.12 }}
                                    className="absolute end-0 top-8 z-30 w-44 rounded-xl border border-line-strong bg-card p-1 shadow-[0_18px_40px_-12px_rgb(0_0_0/0.3)]"
                                >
                                    <li className="px-3 py-1.5 text-[11px] font-medium text-faint">{t('pipeline.moveTo')}</li>
                                    {columns
                                        .filter((c) => c.id !== deal.pipeline_stage_id)
                                        .map((c) => (
                                            <li key={c.id}>
                                                <button
                                                    onClick={() => {
                                                        setMenu(false);
                                                        onMove(deal, c.id);
                                                    }}
                                                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-[13px] hover:bg-pencil/20"
                                                >
                                                    <span className="size-2 rounded-full" style={{ background: stageColor(c.kind, c.position) }} />
                                                    {stage(c.name)}
                                                </button>
                                            </li>
                                        ))}
                                </motion.ul>
                            </>
                        )}
                    </AnimatePresence>
                </div>
            )}
        </motion.div>
    );
}

function Lane({ column, columns, onMove }: { column: Column; columns: Column[]; onMove: (deal: Deal, stageId: number) => void }) {
    const { setNodeRef, isOver } = useDroppable({ id: column.id });
    const { stage, compactMoney, number, t } = useI18n();
    const color = stageColor(column.kind, column.position);

    return (
        <section className="flex w-[78vw] max-w-[300px] shrink-0 snap-center flex-col md:w-auto md:max-w-none md:min-w-[212px] md:flex-1 md:basis-0">
            <header className="mb-3 px-1">
                <div className="flex items-center justify-between gap-2">
                    <h3 className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ background: color }} />
                        <span className="truncate">{stage(column.name)}</span>
                        <span className="rounded-full bg-ink/[0.07] px-2 py-0.5 text-[11px] font-medium text-muted">{number(column.deals_count)}</span>
                    </h3>
                </div>
                <p className="mt-1 text-xs tabular-nums text-muted">
                    {compactMoney(column.total_cents)} · {number(column.probability)}% {t('common.probability')}
                </p>
                <div className="mt-2 h-[3px] rounded-full" style={{ background: color, opacity: 0.85 }} />
            </header>
            <div
                ref={setNodeRef}
                className={cx(
                    'flex min-h-[220px] flex-1 flex-col gap-2.5 rounded-2xl p-2 transition-colors duration-200',
                    isOver ? 'bg-pencil/25 outline-2 -outline-offset-2 outline-dashed outline-pencil-deep' : 'bg-ink/[0.035]',
                )}
            >
                {column.deals.map((deal) => (
                    <DealCard key={deal.id} deal={deal} columns={columns} onMove={onMove} />
                ))}
                {column.deals.length === 0 && (
                    <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-line-strong p-4 text-center text-xs text-faint">
                        {t('pipeline.empty')}
                    </div>
                )}
            </div>
        </section>
    );
}

export default function Pipeline() {
    const { t, stage } = useI18n();
    const toast = useToast();
    const { data, loading, reload, mutate } = useApi<{ data: Column[] }>('/pipeline');
    const [active, setActive] = useState<Deal | null>(null);
    const [creating, setCreating] = useState(false);

    const sensors = useSensors(
        useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
        useSensor(KeyboardSensor),
    );

    const columns = data?.data ?? [];

    const move = async (deal: Deal, stageId: number) => {
        if (stageId === deal.pipeline_stage_id) return;
        const target = columns.find((c) => c.id === stageId);
        if (!target) return;

        mutate((d) => ({
            data: d.data.map((c) => {
                const without = c.deals.filter((x) => x.id !== deal.id);
                if (c.id === stageId) {
                    const deals = [{ ...deal, pipeline_stage_id: stageId }, ...without];
                    return { ...c, deals, deals_count: deals.length, total_cents: deals.reduce((n, x) => n + x.amount_cents, 0) };
                }
                return { ...c, deals: without, deals_count: without.length, total_cents: without.reduce((n, x) => n + x.amount_cents, 0) };
            }),
        }));

        try {
            await api('PUT', `/deals/${deal.id}/stage`, { pipeline_stage_id: stageId });
            toast(`${t('pipeline.moved')} ${stage(target.name)}`);
            void reload();
        } catch (error) {
            if (!(error instanceof ApiError) || error.status !== 401) toast(t('pipeline.moveFailed'), 'bad');
            void reload();
        }
    };

    const onStart = (e: DragStartEvent) => setActive((e.active.data.current?.deal as Deal) ?? null);
    const onEnd = (e: DragEndEvent) => {
        const deal = e.active.data.current?.deal as Deal | undefined;
        setActive(null);
        if (deal && e.over) void move(deal, Number(e.over.id));
    };

    return (
        <>
            <Head title={t('nav.pipeline')} />
            <PageHeader
                title={t('pipeline.title')}
                subtitle={t('pipeline.subtitle')}
                actions={
                    <Button onClick={() => setCreating(true)}>
                        <Plus size={16} />
                        {t('deals.new')}
                    </Button>
                }
            />

            {!data ? (
                <div className="flex gap-4 overflow-hidden">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-96 w-[78vw] max-w-[300px] shrink-0 rounded-2xl md:flex-1" />
                    ))}
                </div>
            ) : (
                <DndContext sensors={sensors} collisionDetection={(args) => { const hits = pointerWithin(args); return hits.length ? hits : rectIntersection(args); }} onDragStart={onStart} onDragEnd={onEnd} onDragCancel={() => setActive(null)}>
                    <div
                        className={cx(
                            'scroll-thin -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 md:mx-0 md:snap-none md:px-0 xl:gap-4',
                            loading && 'opacity-90',
                        )}
                    >
                        {columns.map((c) => (
                            <Lane key={c.id} column={c} columns={columns} onMove={move} />
                        ))}
                    </div>
                    <DragOverlay dropAnimation={{ duration: 220, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }}>
                        {active ? (
                            <div className="w-[280px]">
                                <DealCard deal={active} columns={columns} overlay />
                            </div>
                        ) : null}
                    </DragOverlay>
                </DndContext>
            )}

            <Drawer open={creating} title={t('deals.new')} onClose={() => setCreating(false)}>
                <DealForm
                    onCancel={() => setCreating(false)}
                    onDone={() => {
                        setCreating(false);
                        void reload();
                    }}
                />
            </Drawer>
        </>
    );
}

Pipeline.layout = withLayout;
