import { Head } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { ActivityRow } from '@/components/ActivityRow';
import { Segmented } from '@/components/DataTable';
import { Drawer } from '@/components/Drawer';
import { ActivityForm } from '@/components/forms';
import { useToast } from '@/components/Toast';
import { Avatar, Button, Card, Empty, PageHeader, Skeleton, cx } from '@/components/ui';
import { api, qs, useApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Activity, Task } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

export default function Tasks() {
    const { t, number } = useI18n();
    const toast = useToast();
    const [who, setWho] = useState<'me' | ''>('me');
    const [due, setDue] = useState('');
    const [done, setDone] = useState(false);
    const [editing, setEditing] = useState<Activity | 'new' | null>(null);
    const { data, loading, reload } = useApi<{ data: Task[] }>(
        `/tasks${qs({ assigned_to: who, due, done })}`,
    );
    const mine = useApi<{ data: Task[] }>(`/tasks${qs({ assigned_to: 'me', due: 'overdue' })}`);

    const tasks = data?.data ?? [];
    const overdueMine = mine.data?.data.length ?? 0;

    const toggle = async (a: Activity) => {
        try {
            await api(a.completed_at ? 'DELETE' : 'POST', `/activities/${a.id}/completion`);
            void reload();
            void mine.reload();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };

    return (
        <>
            <Head title={t('nav.tasks')} />
            <PageHeader
                title={t('tasks.title')}
                subtitle={t('tasks.subtitle')}
                actions={
                    <Button onClick={() => setEditing('new')}>
                        <Plus size={16} />
                        {t('activities.new')}
                    </Button>
                }
            />
            {overdueMine > 0 && (
                <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-4 flex items-center gap-3 rounded-xl border border-clay/30 bg-clay/10 px-4 py-3 text-sm text-clay"
                >
                    <span className="relative flex size-2.5">
                        <span className="absolute inline-flex size-full animate-ping rounded-full bg-clay/60" />
                        <span className="relative inline-flex size-2.5 rounded-full bg-clay" />
                    </span>
                    <span className="font-medium">
                        {number(overdueMine)} {t('tasks.overdueCount')}
                    </span>
                </motion.div>
            )}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <Segmented
                    id="task-who"
                    value={who}
                    onChange={setWho}
                    options={[
                        { value: 'me', label: t('tasks.mine') },
                        { value: '', label: t('tasks.everyone') },
                    ]}
                />
                <Segmented
                    id="task-due"
                    value={due}
                    onChange={setDue}
                    options={[
                        { value: '', label: t('tasks.any') },
                        { value: 'overdue', label: t('tasks.overdue') },
                        { value: 'today', label: t('tasks.today') },
                        { value: 'week', label: t('tasks.week') },
                    ]}
                />
                <label className="flex cursor-pointer items-center gap-2 text-[13px] text-muted">
                    <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} className="size-4 accent-ink" />
                    {t('tasks.showDone')}
                </label>
            </div>
            <Card className="overflow-hidden p-0">
                {!data ? (
                    <div className="space-y-3 p-5">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <Skeleton key={i} className="h-12" />
                        ))}
                    </div>
                ) : tasks.length === 0 ? (
                    <Empty text={t('tasks.empty')} />
                ) : (
                    <div className={cx('divide-y divide-line transition-opacity', loading && 'opacity-50')}>
                        {tasks.map((task, i) => (
                            <motion.div
                                key={task.id}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: Math.min(i, 8) * 0.03, duration: 0.25 }}
                                className={cx(
                                    'flex items-start gap-2 border-s-4 ps-4 pe-5 md:ps-5 md:pe-6',
                                    task.overdue ? 'border-clay bg-clay/[0.06]' : 'border-transparent',
                                )}
                            >
                                <div className="min-w-0 flex-1">
                                    <ActivityRow activity={task} onToggle={toggle} onEdit={setEditing} />
                                </div>
                                {task.assigned_to && (
                                    <span title={task.assigned_to.name} className="mt-3.5 shrink-0">
                                        <Avatar name={task.assigned_to.name} size={28} />
                                    </span>
                                )}
                            </motion.div>
                        ))}
                    </div>
                )}
            </Card>
            <Drawer
                open={editing !== null}
                title={editing === 'new' ? t('activities.new') : t('activities.edit')}
                onClose={() => setEditing(null)}
            >
                {editing !== null && (
                    <ActivityForm
                        record={editing === 'new' ? null : (editing as unknown as Record<string, unknown>)}
                        initial={{ kind: 'task' }}
                        onCancel={() => setEditing(null)}
                        onDone={() => {
                            setEditing(null);
                            void reload();
                            void mine.reload();
                        }}
                    />
                )}
            </Drawer>
        </>
    );
}

Tasks.layout = withLayout;
