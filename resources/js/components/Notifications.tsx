import { Bell } from 'lucide-react';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { ActivityRow, isOverdue } from '@/components/ActivityRow';
import { Drawer } from '@/components/Drawer';
import { EmptyState } from '@/components/kit';
import { useToggleActivity } from '@/components/RecordBits';
import { cx } from '@/components/ui';
import { useApi, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Activity, Summary } from '@/lib/types';

type Notifications = { overdue: number; open: boolean; setOpen: (v: boolean) => void };

const Context = createContext<Notifications | null>(null);

/** Owns the overdue count and the drawer once, so the sidebar and mobile bell share one fetch. */
export function NotificationsProvider({ children }: { children: ReactNode }) {
    const { t } = useI18n();
    const [open, setOpen] = useState(false);
    const summary = useApi<{ data: Summary }>('/summary');
    const activities = useApi<Paginator<Activity>>(open ? '/activities?open=true' : null);
    const overdue = summary.data?.data.overdue_activities ?? 0;

    const toggle = useToggleActivity(async () => {
        await Promise.all([activities.reload(), summary.reload()]);
    });

    const list = useMemo(() => [...(activities.data?.data ?? [])].sort((a, b) => (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999')), [activities.data]);
    const value = useMemo(() => ({ overdue, open, setOpen }), [overdue, open]);

    return (
        <Context.Provider value={value}>
            {children}
            <Drawer open={open} title={t('notif.title')} onClose={() => setOpen(false)}>
                {list.length === 0 ? (
                    <EmptyState title={activities.loading ? t('common.loading') : t('notif.empty')} />
                ) : (
                    <div className="divide-y divide-line">
                        {list.map((a) => (
                            <div key={a.id} className={cx(isOverdue(a) && 'border-s-2 border-clay ps-3')}>
                                <ActivityRow activity={a} onToggle={toggle} />
                            </div>
                        ))}
                    </div>
                )}
            </Drawer>
        </Context.Provider>
    );
}

/** Bell with a count of overdue activities. Opens the notifications drawer. */
export function NotificationsButton({ className }: { className?: string }) {
    const { t, number } = useI18n();
    const ctx = useContext(Context);
    if (!ctx) throw new Error('NotificationsButton needs NotificationsProvider');
    const { overdue, setOpen } = ctx;

    return (
        <button
            onClick={() => setOpen(true)}
            aria-label={overdue ? `${t('notif.title')}: ${number(overdue)} ${t('dash.overdue')}` : t('notif.title')}
            className={cx('focus-ring relative grid size-9 place-items-center rounded-lg transition hover:bg-white/10', className)}
        >
            <Bell size={16} />
            {overdue > 0 && (
                <span className="absolute end-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-clay px-1 text-[10px] font-semibold leading-4 text-on-accent tabular-nums">{number(overdue)}</span>
            )}
        </button>
    );
}
