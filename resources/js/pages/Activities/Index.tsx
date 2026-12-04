import { Head } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ActivityRow } from '@/components/ActivityRow';
import { Segmented } from '@/components/DataTable';
import { Drawer } from '@/components/Drawer';
import { FilterBar, FilterTools, SelectInput, useListFilters } from '@/components/kit';
import { ActivityForm } from '@/components/forms';
import { useToast } from '@/components/Toast';
import { Button, Card, Empty, PageHeader, Skeleton } from '@/components/ui';
import { api, qs, useApi, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Activity } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

type View = 'open' | 'done';

export default function Index() {
    const { t, number } = useI18n();
    const toast = useToast();
    const [view, setView] = useState<View>('open');
    const [kind, setKind] = useState('');
    const [page, setPage] = useState(1);
    const lf = useListFilters('activities', '/activities', ['kind', 'view'], true);
    const [editing, setEditing] = useState<Activity | 'new' | null>(null);
    const { data, loading, reload } = useApi<Paginator<Activity>>(
        `/activities${qs({ open: view === 'open', kind, page: page > 1 ? page : null, ...lf.params })}`,
    );

    const rows = (data?.data ?? []).filter((a) => (view === 'open' ? !a.completed_at : !!a.completed_at));
    const sorted = [...rows].sort((a, b) =>
        view === 'open'
            ? (a.due_at ?? '9999').localeCompare(b.due_at ?? '9999')
            : (b.completed_at ?? '').localeCompare(a.completed_at ?? ''),
    );

    const toggle = async (a: Activity) => {
        try {
            await api(a.completed_at ? 'DELETE' : 'POST', `/activities/${a.id}/completion`);
            void reload();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };

    return (
        <>
            <Head title={t('nav.activities')} />
            <PageHeader
                title={t('activities.title')}
                subtitle={t('activities.subtitle')}
                actions={
                    <Button onClick={() => setEditing('new')}>
                        <Plus size={16} />
                        {t('activities.new')}
                    </Button>
                }
            />
            <FilterBar active={lf.chips} onClear={() => lf.setRules([])}>
                <Segmented
                    id="act-view"
                    value={view}
                    onChange={(v) => {
                        setView(v);
                        setPage(1);
                    }}
                    options={[
                        { value: 'open', label: t('activities.open') },
                        { value: 'done', label: t('activities.done') },
                    ]}
                />
                <SelectInput
                    value={kind}
                    onChange={(e) => {
                        setKind(e.target.value);
                        setPage(1);
                    }}
                    aria-label={t('activities.kind')}
                    className="!h-10 !w-auto"
                    options={[{ value: '', label: t('activities.allKinds') }, ...(['call', 'meeting', 'task', 'email', 'note'] as const).map((k) => ({ value: k, label: t(`kind.${k}`) }))]}
                />
                <FilterTools
                    lf={lf}
                    q=""
                    fixedValues={{ view, kind }}
                    onChange={() => setPage(1)}
                    onApply={(v) => {
                        setView(v.filters.view === 'done' ? 'done' : 'open');
                        setKind(v.filters.kind ?? '');
                        setPage(1);
                    }}
                />
            </FilterBar>
            <Card className="px-5 md:px-6">
                {!data ? (
                    <div className="space-y-3 py-5">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <Skeleton key={i} className="h-12" />
                        ))}
                    </div>
                ) : sorted.length === 0 ? (
                    <Empty text={t('activities.empty')} />
                ) : (
                    <div className={`divide-y divide-line transition-opacity ${loading ? 'opacity-50' : ''}`}>
                        {sorted.map((a) => (
                            <ActivityRow key={a.id} activity={a} onToggle={toggle} onEdit={setEditing} />
                        ))}
                    </div>
                )}
            </Card>
            {data && data.last_page > 1 && (
                <div className="mt-4 flex items-center justify-between text-[13px] text-muted">
                    <span>
                        {number(data.current_page)} / {number(data.last_page)}
                    </span>
                    <div className="flex gap-2">
                        <Button variant="soft" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                            {t('common.prev')}
                        </Button>
                        <Button variant="soft" size="sm" disabled={page >= data.last_page} onClick={() => setPage(page + 1)}>
                            {t('common.next')}
                        </Button>
                    </div>
                </div>
            )}
            <Drawer
                open={editing !== null}
                title={editing === 'new' ? t('activities.new') : t('activities.edit')}
                onClose={() => setEditing(null)}
            >
                {editing !== null && (
                    <ActivityForm
                        record={editing === 'new' ? null : (editing as unknown as Record<string, unknown>)}
                        onCancel={() => setEditing(null)}
                        onDone={() => {
                            setEditing(null);
                            void reload();
                        }}
                    />
                )}
            </Drawer>
        </>
    );
}

Index.layout = withLayout;
