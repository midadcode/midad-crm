import { Head, router, usePage } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import { CsvTools } from '@/components/CsvTools';
import { DataTable, Segmented, type Column } from '@/components/DataTable';
import { Drawer } from '@/components/Drawer';
import { EntityForm, type FieldSpec } from '@/components/EntityForm';
import { BackLink } from '@/components/RecordBits';
import { useToast } from '@/components/Toast';
import { OwnerFilter, UserSelect } from '@/components/UserSelect';
import { Button, PageHeader, Skeleton } from '@/components/ui';
import { api, qs, useApi, useDebounced, type Paginator } from '@/lib/api';
import { useI18n, type TKey } from '@/lib/i18n';
import { withLayout } from '@/layouts/AppLayout';
import { Confirm } from './overlays';
import { FilterBar, Menu, Pagination, type ActiveFilter } from './navigation';
import { KanbanBoard } from './advanced';
import { SelectInput } from './fields';
import { FilterBuilder, paramRules, ruleChips, ruleParams, useFilterFields, useRuleLabels, type Rule } from './filterbuilder';
import { SavedViews, useSavedViews } from './views';

type I18n = ReturnType<typeof useI18n>;

export type FilterSpec =
    | { kind: 'segmented'; param: string; options: Array<{ value: string; label: TKey }>; /** Query value for a choice; return null to omit it. */ query?: (v: string) => string | boolean | null }
    | { kind: 'select'; param: string; label: TKey; options: Array<{ value: string; label: TKey }> }
    | { kind: 'owner'; param: string };

/** A field the selection can be changed on at once. The API takes it as a partial update on each record. */
export type BulkSpec = { kind: 'select'; param: string; label: TKey; options: Array<{ value: string; label: TKey }> } | { kind: 'owner'; param: string };

/** Board view: one column per value of a field. Moving a card updates that field. */
export type BoardSpec<T> = { param: string; columns: Array<{ value: string; label: TKey; tone: string }>; value: (row: T) => string; card: (row: T, ui: I18n) => ReactNode };

export type ResourceConfig<T extends { id: number }> = {
    /** Used for ids and CSV. */
    key: string;
    endpoint: string;
    title: TKey;
    subtitle: TKey;
    navLabel: TKey;
    newLabel: TKey;
    editLabel: TKey;
    /** Omit when the list endpoint has no q filter: the search box is then not shown. */
    searchPlaceholder?: TKey;
    deleteConfirm: TKey;
    emptyText?: TKey;
    columns: (ui: I18n) => Column<T>[];
    fields?: (ui: I18n) => FieldSpec[];
    /** Custom form for records that need more than a flat field list (loaded options, nested items). Gets the same props the generated form would. */
    form?: ComponentType<{ record: Record<string, unknown> | null; onDone: (saved: Record<string, unknown>) => void; onCancel: () => void }>;
    initial?: Record<string, string | number | null>;
    transformIn?: (record: Record<string, unknown>) => Record<string, string | number | null>;
    transformOut?: (values: Record<string, string | number | null>) => Record<string, unknown>;
    filters?: FilterSpec[];
    /** Fields offered in the bar that appears when rows are selected. */
    bulk?: BulkSpec[];
    /** Adds a list/board switch to the toolbar. */
    board?: BoardSpec<T>;
    /** Where a row click goes. Omit to open the edit drawer. */
    href?: (row: T) => string;
    csv?: 'contacts' | 'companies';
    /** The API serves /{endpoint}/filters and saved views for this list: adds the operator filter builder and saved views. */
    filterable?: boolean;
    /** Set false when editing happens on the detail page, so the row menu only offers Delete. */
    editable?: boolean;
    /** Wider create drawer, for builders. */
    wideForm?: boolean;
    /** Detail page: heading, facts and where Back goes. */
    detail?: {
        title: (row: T) => string;
        subtitle?: (row: T, ui: I18n) => string;
        facts: (row: T, ui: I18n) => Array<{ label: string; value: ReactNode }>;
        aside?: (row: T, ui: I18n) => ReactNode;
    };
};

const bulkSelect = '!h-8 !w-auto rounded-lg !border-0 !bg-paper/15 px-3 text-sm !text-paper [&>option]:text-ink';

const useRole = () => (usePage().props as { user?: { role?: string } }).user?.role;

/** A complete list: header, filters, table, edit drawer, row menu, delete and bulk delete. */
export function ResourceList<T extends { id: number }>({ config, embedded }: { config: ResourceConfig<T>; embedded?: boolean }) {
    const ui = useI18n();
    const { t, number } = ui;
    const toast = useToast();
    const role = useRole();
    const canWrite = role !== 'viewer';
    const canDelete = role === 'admin';

    const [q, setQ] = useState('');
    const [page, setPage] = useState(1);
    const [filters, setFilters] = useState<Record<string, string>>({});
    const [editing, setEditing] = useState<T | 'new' | null>(null);
    const [removing, setRemoving] = useState<number[] | null>(null);
    const [selected, setSelected] = useState<number[]>([]);
    const [busy, setBusy] = useState(false);
    const [view, setView] = useState<'list' | 'board'>('list');
    const debounced = useDebounced(q);
    const [rules, setRules] = useState<Rule[]>([]);
    const views = useSavedViews(config.key, !!config.filterable);
    const builtFields = useFilterFields(config.endpoint, !!config.filterable);
    const ruleLabels = useRuleLabels();
    const fixedParams = (config.filters ?? []).map((f) => f.param);
    const builderFields = builtFields.filter((f) => !f.field.endsWith('_id') && !fixedParams.includes(f.field));

    const params: Record<string, string | number | boolean | null> = { q: debounced, page: page > 1 ? page : null, ...ruleParams(rules) };
    for (const f of config.filters ?? []) {
        const v = filters[f.param] ?? '';
        params[f.param] = f.kind === 'segmented' && f.query ? f.query(v) : v;
    }
    const { data, loading, reload } = useApi<Paginator<T>>(`${config.endpoint}${qs(params)}`);

    const bulkUpdate = async (ids: number[], param: string, value: string) => {
        try {
            await Promise.all(ids.map((id) => api('PUT', `${config.endpoint}/${id}`, { [param]: value })));
            toast(ids.length > 1 ? `${number(ids.length)} ${t('common.updatedCount')}` : t('common.saved'));
            setSelected([]);
            void reload();
        } catch {
            toast(t('common.error'), 'bad');
        }
    };

    const setFilter = (param: string, v: string) => {
        setFilters((s) => ({ ...s, [param]: v }));
        setPage(1);
    };

    const active: ActiveFilter[] = [];
    for (const f of config.filters ?? []) {
        const v = filters[f.param];
        if (!v) continue;
        if (f.kind === 'select') active.push({ key: f.param, label: `${t(f.label)}: ${t(f.options.find((o) => o.value === v)?.label ?? f.label)}`, onRemove: () => setFilter(f.param, '') });
    }

    active.push(...ruleChips(rules, builderFields, { ...ui, ...ruleLabels }, (id) => setRules((r) => r.filter((x) => x.id !== id))));

    const remove = async () => {
        if (!removing) return;
        setBusy(true);
        try {
            await Promise.all(removing.map((id) => api('DELETE', `${config.endpoint}/${id}`)));
            toast(removing.length > 1 ? `${number(removing.length)} ${t('common.deletedCount')}` : t('common.deleted'));
            setSelected([]);
            void reload();
        } catch {
            toast(t('common.error'), 'bad');
        } finally {
            setBusy(false);
            setRemoving(null);
        }
    };

    const columns: Column<T>[] = [
        ...config.columns(ui),
        {
            header: '',
            align: 'end',
            className: 'w-12',
            cell: (row) => (
                <Menu
                    items={[
                        { label: t('common.edit'), icon: <Pencil size={15} />, hidden: !canWrite || config.editable === false, onSelect: () => setEditing(row) },
                        { label: t('common.delete'), icon: <Trash2 size={15} />, danger: true, hidden: !canDelete, onSelect: () => setRemoving([row.id]) },
                    ]}
                />
            ),
        },
    ];

    const create = canWrite && (
        <Button onClick={() => setEditing('new')}>
            <Plus size={16} />
            {t(config.newLabel)}
        </Button>
    );

    return (
        <>
            {!embedded && (
                <>
                    <Head title={t(config.navLabel)} />
                    <PageHeader
                        title={t(config.title)}
                        subtitle={t(config.subtitle)}
                        actions={
                            <div className="flex flex-wrap items-center gap-2">
                                {config.csv && <CsvTools kind={config.csv} canImport={canWrite} onImported={() => void reload()} />}
                                {create}
                            </div>
                        }
                    />
                </>
            )}
            <FilterBar
                search={q}
                onSearch={
                    config.searchPlaceholder
                        ? (v) => {
                              setQ(v);
                              setPage(1);
                          }
                        : undefined
                }
                placeholder={config.searchPlaceholder ? t(config.searchPlaceholder) : undefined}
                active={active}
                onClear={() => {
                    setFilters({});
                    setRules([]);
                }}
                trailing={embedded ? create : undefined}
            >
                {config.filterable && (
                    <>
                        <SavedViews
                            store={views}
                            current={{ q, filters: { ...filters, ...ruleParams(rules) } }}
                            onApply={(v) => {
                                setQ(v.q);
                                setFilters(Object.fromEntries(Object.entries(v.filters).filter(([k]) => fixedParams.includes(k))));
                                setRules(paramRules(v.filters, fixedParams));
                                setPage(1);
                            }}
                        />
                        <FilterBuilder
                            fields={builderFields}
                            rules={rules}
                            onChange={(r) => {
                                setRules(r);
                                setPage(1);
                            }}
                        />
                    </>
                )}
                {(config.filters ?? []).map((f) =>
                    f.kind === 'segmented' ? (
                        <Segmented key={f.param} id={`${config.key}-${f.param}`} value={filters[f.param] ?? ''} onChange={(v) => setFilter(f.param, v)} options={f.options.map((o) => ({ value: o.value, label: t(o.label) }))} />
                    ) : f.kind === 'owner' ? (
                        <OwnerFilter key={f.param} value={filters[f.param] ?? ''} onChange={(v) => setFilter(f.param, v)} />
                    ) : (
                        <SelectInput key={f.param} aria-label={t(f.label)} className="!h-10 !w-auto" value={filters[f.param] ?? ''} onChange={(e) => setFilter(f.param, e.target.value)} options={[{ value: '', label: t(f.label) }, ...f.options.map((o) => ({ value: o.value, label: t(o.label) }))]} />
                    ),
                )}
            {config.board && (
                    <Segmented
                        id={`${config.key}-view`}
                        value={view}
                        onChange={setView}
                        options={[
                            { value: 'list', label: t('common.list') },
                            { value: 'board', label: t('common.board') },
                        ]}
                    />
                )}
            </FilterBar>
            {config.board && view === 'board' ? (
                <>
                    <KanbanBoard
                        columns={config.board.columns.map((c) => ({ id: c.value, title: t(c.label), tone: c.tone }))}
                        items={data?.data ?? []}
                        columnOf={config.board.value}
                        onMove={(row, to) => void bulkUpdate([row.id], config.board!.param, to)}
                        renderCard={(row) => config.board!.card(row, ui)}
                        moveLabel={t('common.moveTo')}
                        emptyText={t('common.noRecords')}
                    />
                    {data && <Pagination page={data.current_page} last={data.last_page} total={data.total} onPage={setPage} />}
                </>
            ) : (
                <DataTable
                    columns={columns}
                    page={data}
                    loading={loading}
                    href={config.href}
                    onRow={config.href || !canWrite || config.editable === false ? undefined : (row) => setEditing(row)}
                    onPage={setPage}
                    emptyText={t(config.emptyText ?? 'common.noRecords')}
                    emptyAction={create || undefined}
                    selectable={canDelete || (canWrite && !!config.bulk?.length)}
                    selected={selected}
                    onSelect={setSelected}
                    bulkActions={(ids) => (
                        <>
                            {canWrite &&
                                config.bulk?.map((b) =>
                                    b.kind === 'owner' ? (
                                        <UserSelect key={b.param} value="" onChange={(v) => v && void bulkUpdate(ids, b.param, v)} empty={t('common.assignOwner')} label={t('common.assignOwner')} className={bulkSelect} />
                                    ) : (
                                        <select key={b.param} value="" aria-label={t(b.label)} onChange={(e) => e.target.value && void bulkUpdate(ids, b.param, e.target.value)} className={bulkSelect}>
                                            <option value="">{t(b.label)}</option>
                                            {b.options.map((o) => (
                                                <option key={o.value} value={o.value}>
                                                    {t(o.label)}
                                                </option>
                                            ))}
                                        </select>
                                    ),
                                )}
                            {canDelete && (
                                <Button size="sm" variant="soft" className="!bg-paper/15 !text-paper hover:!bg-paper/25" onClick={() => setRemoving(ids)}>
                                    <Trash2 size={14} />
                                    {t('common.deleteSelected')}
                                </Button>
                            )}
                        </>
                    )}
                />
            )}
            <Drawer open={editing !== null} title={editing === 'new' ? t(config.newLabel) : t(config.editLabel)} onClose={() => setEditing(null)} wide={config.wideForm}>
                {editing !== null &&
                    (config.form ? (
                        <config.form
                            record={editing === 'new' ? null : (editing as unknown as Record<string, unknown>)}
                            onCancel={() => setEditing(null)}
                            onDone={(saved) => {
                                setEditing(null);
                                void reload();
                                if (editing === 'new' && config.href) router.visit(config.href(saved as unknown as T));
                            }}
                        />
                    ) : (
                        <EntityForm
                            endpoint={config.endpoint}
                            id={editing === 'new' ? undefined : editing.id}
                            record={editing === 'new' ? null : (editing as unknown as Record<string, unknown>)}
                            fields={config.fields?.(ui) ?? []}
                            initial={config.initial}
                            transformIn={config.transformIn}
                            transformOut={config.transformOut}
                            onCancel={() => setEditing(null)}
                            onDone={(saved) => {
                                setEditing(null);
                                void reload();
                                if (editing === 'new' && config.href) router.visit(config.href(saved as unknown as T));
                            }}
                        />
                    ))}
            </Drawer>
            <Confirm
                open={removing !== null}
                text={removing && removing.length > 1 ? t('common.deleteSelectedConfirm') : t(config.deleteConfirm)}
                confirmLabel={t('common.delete')}
                busy={busy}
                onConfirm={remove}
                onCancel={() => setRemoving(null)}
            />
        </>
    );
}

/** A generated detail page from config.detail. */
export function ResourceShow<T extends { id: number }>({ config, id, embedded }: { config: ResourceConfig<T>; id: number; embedded?: boolean }) {
    const ui = useI18n();
    const { t } = ui;
    const toast = useToast();
    const role = useRole();
    const record = useApi<{ data: T }>(`${config.endpoint}/${id}`);
    const [editing, setEditing] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const d = config.detail;
    const row = record.data?.data;

    if (!d) return null;
    if (!row) return <Skeleton className="h-64 rounded-2xl" />;

    const back = config.href ? config.href({ id } as T).replace(/\/\d+$/, '') : '/';
    const del = async () => {
        try {
            await api('DELETE', `${config.endpoint}/${id}`);
            toast(t('common.deleted'));
            router.visit(back);
        } catch {
            toast(t('common.error'), 'bad');
            setConfirm(false);
        }
    };

    return (
        <>
            {!embedded && (
                <>
                    <Head title={d.title(row)} />
                    <BackLink href={back} label={t(config.navLabel)} />
                </>
            )}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-[26px] font-semibold leading-tight tracking-tight md:text-[32px]">{d.title(row)}</h1>
                    {d.subtitle && <p className="mt-1.5 text-sm text-muted">{d.subtitle(row, ui)}</p>}
                </div>
                {role !== 'viewer' && (
                    <div className="flex items-center gap-2">
                        <Button variant="soft" onClick={() => setEditing(true)}>
                            <Pencil size={15} />
                            {t('common.edit')}
                        </Button>
                        {role === 'admin' && (
                            <Button variant="danger" aria-label={t('common.delete')} onClick={() => setConfirm(true)}>
                                <Trash2 size={15} />
                            </Button>
                        )}
                    </div>
                )}
            </div>
            <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
                <dl className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-2xl border border-line bg-card p-6">
                    {d.facts(row, ui).map((f) => (
                        <div key={f.label} className="min-w-0">
                            <dt className="text-xs text-muted">{f.label}</dt>
                            <dd className="mt-1 text-[14.5px]">{f.value ?? <span className="text-faint">—</span>}</dd>
                        </div>
                    ))}
                </dl>
                {d.aside && <aside>{d.aside(row, ui)}</aside>}
            </div>
            <Drawer open={editing} title={t(config.editLabel)} onClose={() => setEditing(false)}>
                <EntityForm
                    endpoint={config.endpoint}
                    id={id}
                    record={row as unknown as Record<string, unknown>}
                    fields={config.fields?.(ui) ?? []}
                    initial={config.initial}
                    transformIn={config.transformIn}
                    transformOut={config.transformOut}
                    onCancel={() => setEditing(false)}
                    onDone={() => {
                        setEditing(false);
                        void record.reload();
                    }}
                />
            </Drawer>
            <Confirm open={confirm} text={t(config.deleteConfirm)} confirmLabel={t('common.delete')} onConfirm={del} onCancel={() => setConfirm(false)} />
        </>
    );
}

/** One config in, a full list page and detail page out. */
export function defineResource<T extends { id: number }>(config: ResourceConfig<T>) {
    function ListPage() {
        return <ResourceList config={config} />;
    }
    ListPage.layout = withLayout;

    function ShowPage({ id }: { id: number }) {
        return <ResourceShow config={config} id={id} />;
    }
    ShowPage.layout = withLayout;

    return { config, ListPage, ShowPage };
}
