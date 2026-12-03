import { router } from '@inertiajs/react';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link } from '@inertiajs/react';
import { useState, type ReactNode } from 'react';
import { ConfirmDialog } from '@/components/Drawer';
import { useToast } from '@/components/Toast';
import { ActivityRow } from '@/components/ActivityRow';
import { EmptyState } from '@/components/kit';
import { Badge, Button, Skeleton, stageTone } from '@/components/ui';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Activity, Deal } from '@/lib/types';

export function BackLink({ href, label }: { href: string; label: string }) {
    return (
        <Link href={href} className="focus-ring mb-5 inline-flex items-center gap-1.5 rounded text-[13px] font-medium text-muted transition hover:text-ink">
            <ArrowLeft size={15} className="rtl:rotate-180" />
            {label}
        </Link>
    );
}

export function RecordActions({
    onEdit,
    endpoint,
    id,
    confirmText,
    backTo,
}: {
    onEdit: () => void;
    endpoint: string;
    id: number;
    confirmText: string;
    backTo: string;
}) {
    const { t } = useI18n();
    const toast = useToast();
    const [confirm, setConfirm] = useState(false);
    const [busy, setBusy] = useState(false);

    const remove = async () => {
        setBusy(true);
        try {
            await api('DELETE', `${endpoint}/${id}`);
            toast(t('common.deleted'));
            router.visit(backTo);
        } catch {
            toast(t('common.error'), 'bad');
            setBusy(false);
            setConfirm(false);
        }
    };

    return (
        <>
            <Button variant="soft" onClick={onEdit}>
                <Pencil size={15} />
                {t('common.edit')}
            </Button>
            <Button variant="danger" onClick={() => setConfirm(true)} aria-label={t('common.delete')}>
                <Trash2 size={15} />
            </Button>
            <ConfirmDialog open={confirm} text={confirmText} confirmLabel={t('common.delete')} busy={busy} onConfirm={remove} onCancel={() => setConfirm(false)} />
        </>
    );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
    if (children === null || children === undefined || children === '') return null;
    return (
        <div>
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 text-[14.5px]">{children}</dd>
        </div>
    );
}

export function RecordSkeleton() {
    return (
        <>
            <Skeleton className="mb-6 h-10 w-72" />
            <Skeleton className="h-64 rounded-2xl" />
        </>
    );
}

/** Completes or reopens an activity, then refreshes whichever record shows it. */
export function useToggleActivity(reload: () => Promise<unknown> | void) {
    const { t } = useI18n();
    const toast = useToast();
    return async (a: Pick<Activity, 'id' | 'completed_at'>) => {
        try {
            await api(a.completed_at ? 'DELETE' : 'POST', `/activities/${a.id}/completion`);
            await reload();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };
}

export function ActivityList({ items, onToggle, onLog, linked }: { items: Activity[]; onToggle: (a: Activity) => void; onLog: () => void; linked?: boolean }) {
    const { t } = useI18n();
    return (
        <>
            <div className="mb-3 flex justify-end">
                <Button size="sm" variant="soft" onClick={onLog}>
                    <Plus size={14} />
                    {t('activities.new')}
                </Button>
            </div>
            {items.length === 0 ? (
                <EmptyState title={t('deals.noTimeline')} />
            ) : (
                <div className="divide-y divide-line">
                    {items.map((a) => (
                        <ActivityRow key={a.id} activity={a} onToggle={onToggle} linked={linked} />
                    ))}
                </div>
            )}
        </>
    );
}

export function DealRows({ deals }: { deals: Deal[] }) {
    const { t, money, stage } = useI18n();
    if (deals.length === 0) return <EmptyState title={t('common.noRecords')} />;
    return (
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
    );
}
