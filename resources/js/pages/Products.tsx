import { Head, usePage } from '@inertiajs/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable, SearchBox, Segmented, type Column } from '@/components/DataTable';
import { Drawer } from '@/components/Drawer';
import { EntityForm, type FieldSpec } from '@/components/EntityForm';
import { Badge, Button, PageHeader } from '@/components/ui';
import { qs, useApi, useDebounced, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Product } from '@/lib/types';
import { withLayout } from '@/layouts/AppLayout';

function ProductForm({ record, onDone, onCancel }: { record: Product | null; onDone: () => void; onCancel: () => void }) {
    const { t } = useI18n();
    const fields: FieldSpec[] = [
        { name: 'sku', label: 'products.sku', type: 'text', required: true, half: true, dir: 'ltr' },
        { name: 'name', label: 'products.name', type: 'text', required: true, half: true },
        { name: 'price', label: 'products.price', type: 'number', step: '0.01', required: true, half: true, dir: 'ltr' },
        {
            name: 'currency',
            label: 'doc.currency',
            type: 'select',
            half: true,
            options: ['EGP', 'USD', 'EUR', 'SAR', 'AED'].map((c) => ({ value: c, label: c })),
        },
        {
            name: 'active',
            label: 'products.status',
            type: 'select',
            required: true,
            options: [
                { value: 'yes', label: t('products.active') },
                { value: 'no', label: t('products.inactive') },
            ],
        },
        { name: 'description', label: 'products.description', type: 'textarea' },
    ];

    return (
        <EntityForm
            endpoint="/products"
            id={record?.id}
            record={record as unknown as Record<string, unknown> | null}
            fields={fields}
            initial={{ currency: 'EGP', active: 'yes' }}
            transformIn={(r) => ({
                sku: r.sku as string,
                name: r.name as string,
                price: (r.price_cents as number) / 100,
                currency: r.currency as string,
                active: r.active ? 'yes' : 'no',
                description: (r.description as string | null) ?? '',
            })}
            transformOut={(v) => ({
                sku: v.sku,
                name: v.name,
                price_cents: Math.round(Number(v.price) * 100),
                currency: v.currency,
                active: v.active === 'yes',
                description: v.description,
            })}
            onDone={onDone}
            onCancel={onCancel}
        />
    );
}

export default function Products() {
    const { t, money } = useI18n();
    const role = (usePage().props as { user?: { role?: string } }).user?.role;
    const [q, setQ] = useState('');
    const [active, setActive] = useState('');
    const [page, setPage] = useState(1);
    const [editing, setEditing] = useState<Product | 'new' | null>(null);
    const debounced = useDebounced(q);
    const { data, loading, reload } = useApi<Paginator<Product>>(`/products${qs({ q: debounced, active: active === 'yes', page: page > 1 ? page : null })}`);

    const columns: Column<Product>[] = [
        { header: t('products.name'), cell: (p) => <span className="font-medium">{p.name}</span> },
        { header: t('products.sku'), desktopOnly: true, cell: (p) => <span className="text-muted" dir="ltr">{p.sku}</span> },
        { header: t('products.price'), align: 'end', cell: (p) => <span className="font-medium tabular-nums">{money(p.price_cents, p.currency)}</span> },
        { header: t('products.status'), align: 'end', cell: (p) => <Badge tone={p.active ? 'moss' : 'neutral'}>{t(p.active ? 'products.active' : 'products.inactive')}</Badge> },
    ];

    return (
        <>
            <Head title={t('nav.products')} />
            <PageHeader
                title={t('products.title')}
                subtitle={t('products.subtitle')}
                actions={
                    role !== 'viewer' && (
                        <Button onClick={() => setEditing('new')}>
                            <Plus size={16} />
                            {t('products.new')}
                        </Button>
                    )
                }
            />
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <Segmented
                    id="product-active"
                    value={active}
                    onChange={(v) => {
                        setActive(v);
                        setPage(1);
                    }}
                    options={[
                        { value: '', label: t('products.all') },
                        { value: 'yes', label: t('products.active') },
                    ]}
                />
                <SearchBox
                    value={q}
                    onChange={(v) => {
                        setQ(v);
                        setPage(1);
                    }}
                    placeholder={t('products.search')}
                />
            </div>
            <DataTable
                columns={columns}
                page={data}
                loading={loading}
                onRow={role === 'viewer' ? undefined : (p) => setEditing(p)}
                onPage={setPage}
                emptyText={t('doc.empty')}
            />
            <Drawer open={editing !== null} title={editing === 'new' ? t('products.new') : t('products.edit')} onClose={() => setEditing(null)}>
                {editing !== null && (
                    <ProductForm
                        record={editing === 'new' ? null : editing}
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

Products.layout = withLayout;
