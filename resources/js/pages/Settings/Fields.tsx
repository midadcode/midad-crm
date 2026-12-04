import { Head } from '@inertiajs/react';
import { ArrowDown, ArrowUp, EyeOff, ListPlus, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Drawer } from '@/components/Drawer';
import { FieldEditor } from '@/components/FieldEditor';
import { FieldRemoval } from '@/components/FieldRemoval';
import { Badge, Button, Card, PageHeader, Skeleton } from '@/components/ui';
import { EmptyState, Tabs } from '@/components/kit/primitives';
import { refreshFieldDefs } from '@/components/kit/customfields';
import { Menu } from '@/components/kit/navigation';
import { SortableList } from '@/components/kit/advanced';
import { useToast } from '@/components/Toast';
import { api, useApi } from '@/lib/api';
import { customModules, defLabel, type CustomModule, type FieldDef } from '@/lib/customFields';
import { useI18n, type TKey } from '@/lib/i18n';
import { withLayout } from '@/layouts/AppLayout';

const moveBy = <T,>(list: T[], from: number, by: number): T[] => {
    const next = [...list];
    const [item] = next.splice(from, 1);
    next.splice(from + by, 0, item);

    return next;
};

function FieldRow({ def, index, count, onEdit, onRemove, onMove, onRestore }: { def: FieldDef; index: number; count: number; onEdit: () => void; onRemove: () => void; onMove: (by: -1 | 1) => void; onRestore: () => void }) {
    const { t, lang } = useI18n();

    return (
        <div className="flex items-center gap-3 py-0.5">
            <button type="button" onClick={onEdit} className="focus-ring min-w-0 flex-1 rounded-lg px-1 py-1 text-start">
                <p className="truncate text-[14.5px] font-medium">{defLabel(def, lang)}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <span dir="ltr" className="font-mono">{def.key}</span>
                    <span aria-hidden>·</span>
                    <span>{t(`fields.type.${def.type}` as TKey)}</span>
                    {def.required && <Badge tone="clay">{t('fields.required')}</Badge>}
                </p>
            </button>
            <Menu
                items={[
                    { label: t('common.edit'), icon: <Pencil size={15} />, onSelect: onEdit },
                    { label: t('fields.moveUp'), icon: <ArrowUp size={15} />, hidden: !def.active || index === 0, onSelect: () => onMove(-1) },
                    { label: t('fields.moveDown'), icon: <ArrowDown size={15} />, hidden: !def.active || index === count - 1, onSelect: () => onMove(1) },
                    { label: t('fields.reactivate'), icon: <RotateCcw size={15} />, hidden: def.active, onSelect: onRestore },
                    { label: def.active ? t('fields.deactivate') : t('fields.delete'), icon: def.active ? <EyeOff size={15} /> : <Trash2 size={15} />, danger: true, onSelect: onRemove },
                ]}
            />
        </div>
    );
}

export default function Fields() {
    const { t } = useI18n();
    const toast = useToast();
    const [module, setModule] = useState<CustomModule>('contacts');
    const [editing, setEditing] = useState<FieldDef | 'new' | null>(null);
    const [removing, setRemoving] = useState<FieldDef | null>(null);
    const [order, setOrder] = useState<FieldDef[] | null>(null);
    const all = useApi<{ data: FieldDef[] }>('/field-definitions');
    const { reload } = all;

    const mine = useMemo(() => (all.data?.data ?? []).filter((d) => d.module === module).sort((a, b) => a.position - b.position || a.id - b.id), [all.data, module]);
    const active = order ?? mine.filter((d) => d.active);
    const inactive = mine.filter((d) => !d.active);
    const countOf = (m: CustomModule) => (all.data?.data ?? []).filter((d) => d.module === m && d.active).length;

    const changed = async () => {
        await reload();
        refreshFieldDefs(module);
    };

    // A drag or a move changes the order on screen at once; the API gets it once the list has been still for a moment.
    useEffect(() => {
        if (!order) return;
        const wait = setTimeout(() => {
            api('PUT', '/field-definitions/reorder', { module, ids: [...order, ...inactive].map((d) => d.id) })
                .then(async () => {
                    setOrder(null);
                    await changed();
                    toast(t('fields.reordered'));
                })
                .catch(() => toast(t('common.error'), 'bad'));
        }, 600);

        return () => clearTimeout(wait);
    }, [order]);

    const restore = async (def: FieldDef) => {
        try {
            await api('PUT', `/field-definitions/${def.id}`, { active: true });
            toast(t('fields.reactivated'));
            await changed();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };

    const row = (def: FieldDef, i: number, list: FieldDef[]) => (
        <FieldRow
            def={def}
            index={i}
            count={list.length}
            onEdit={() => setEditing(def)}
            onRemove={() => setRemoving(def)}
            onMove={(by) => setOrder(moveBy(list, i, by))}
            onRestore={() => void restore(def)}
        />
    );

    return (
        <>
            <Head title={t('nav.fields')} />
            <PageHeader
                title={t('nav.fields')}
                subtitle={t('fields.subtitle')}
                actions={
                    <Button onClick={() => setEditing('new')}>
                        <Plus size={16} />
                        {t('fields.add')}
                    </Button>
                }
            />
            <div className="mb-5 overflow-x-auto">
                <Tabs value={module} onChange={setModule} label={t('fields.module')} items={customModules.map((m) => ({ value: m, label: t(`nav.${m}` as TKey), count: countOf(m) }))} />
            </div>

            {!all.data ? (
                <Skeleton className="h-48 rounded-2xl" />
            ) : mine.length === 0 ? (
                <Card className="p-2">
                    <EmptyState
                        icon={<ListPlus size={26} />}
                        title={t('fields.empty')}
                        text={t('fields.emptyText')}
                        action={
                            <Button onClick={() => setEditing('new')}>
                                <Plus size={16} />
                                {t('fields.add')}
                            </Button>
                        }
                    />
                </Card>
            ) : (
                <div className="grid gap-6">
                    {active.length > 0 && (
                        <section aria-label={t(`nav.${module}` as TKey)}>
                            <p className="mb-2.5 text-xs text-muted">{t('fields.reorderHint')}</p>
                            <SortableList items={active} onChange={setOrder} getKey={(d) => String(d.id)} dragLabel={t('fields.drag')} render={(d, i) => row(d, i, active)} />
                        </section>
                    )}
                    {inactive.length > 0 && (
                        <section aria-label={t('fields.inactive')}>
                            <h2 className="text-sm font-semibold">{t('fields.inactive')}</h2>
                            <p className="mb-2.5 mt-0.5 text-xs text-muted">{t('fields.inactiveHint')}</p>
                            <Card className="divide-y divide-line px-4 py-1.5 md:px-5">
                                {inactive.map((d, i) => (
                                    <div key={d.id} className="py-1.5 opacity-80">
                                        {row(d, i, inactive)}
                                    </div>
                                ))}
                            </Card>
                        </section>
                    )}
                </div>
            )}

            <Drawer open={editing !== null} title={editing === 'new' || editing === null ? t('fields.add') : t('fields.edit')} onClose={() => setEditing(null)} wide>
                {editing !== null && (
                    <FieldEditor
                        key={editing === 'new' ? `new-${module}` : editing.id}
                        module={module}
                        def={editing === 'new' ? null : editing}
                        onCancel={() => setEditing(null)}
                        onDone={() => {
                            setEditing(null);
                            void changed();
                        }}
                    />
                )}
            </Drawer>
            <FieldRemoval
                def={removing}
                onClose={() => setRemoving(null)}
                onDone={() => {
                    setRemoving(null);
                    void changed();
                }}
            />
        </>
    );
}

Fields.layout = withLayout;
