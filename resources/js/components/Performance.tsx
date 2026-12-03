import { Card, Avatar, Empty, Reveal } from '@/components/ui';
import { BarChart } from '@/components/kit';
import { useI18n } from '@/lib/i18n';
import type { Column, Deal } from '@/lib/types';

const MONTHS = 6;

/** Won deals from the pipeline board, which already carries every deal with its owner. */
const wonDeals = (columns: Column[]): Deal[] => columns.filter((c) => c.kind === 'won').flatMap((c) => c.deals);

export function monthlyRevenue(deals: Deal[], now = new Date()) {
    const buckets = Array.from({ length: MONTHS }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (MONTHS - 1 - i), 1);
        return { key: `${d.getFullYear()}-${d.getMonth()}`, date: d, value: 0 };
    });
    for (const deal of deals) {
        if (!deal.closed_at) continue;
        const d = new Date(deal.closed_at);
        const bucket = buckets.find((b) => b.key === `${d.getFullYear()}-${d.getMonth()}`);
        if (bucket) bucket.value += deal.amount_cents;
    }
    return buckets;
}

export function leaderboard(deals: Deal[]) {
    const byOwner = new Map<number | null, { name: string | null; value: number; count: number }>();
    for (const d of deals) {
        const id = d.owner?.id ?? null;
        const row = byOwner.get(id) ?? { name: d.owner?.name ?? null, value: 0, count: 0 };
        row.value += d.amount_cents;
        row.count += 1;
        byOwner.set(id, row);
    }
    return [...byOwner.values()].sort((a, b) => b.value - a.value);
}

export function Performance({ columns, index }: { columns: Column[]; index: number }) {
    const { t, number, lang, compactMoney } = useI18n();
    const won = wonDeals(columns);
    const month = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { month: 'short' });
    const rows = leaderboard(won);
    const top = Math.max(1, ...rows.map((r) => r.value));

    return (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Reveal index={index}>
                <Card className="h-full p-5 md:p-6">
                    <h2 className="text-[15px] font-semibold">{t('dash.revenueByMonth')}</h2>
                    <p className="mt-0.5 text-xs text-muted">{t('dash.revenueHint')}</p>
                    <div className="mt-6">
                        <BarChart height={180} data={monthlyRevenue(won).map((b) => ({ label: month.format(b.date), value: b.value }))} format={(n) => compactMoney(n)} />
                    </div>
                </Card>
            </Reveal>
            <Reveal index={index + 1}>
                <Card className="h-full p-5 md:p-6">
                    <h2 className="text-[15px] font-semibold">{t('dash.leaderboard')}</h2>
                    <p className="mt-0.5 text-xs text-muted">{t('dash.leaderboardHint')}</p>
                    {rows.length === 0 ? (
                        <Empty text={t('dash.noWon')} />
                    ) : (
                        <ol className="mt-5 space-y-4">
                            {rows.map((r, i) => (
                                <li key={r.name ?? 'none'} className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
                                    <span className="w-4 text-center text-xs tabular-nums text-faint">{number(i + 1)}</span>
                                    <div className="min-w-0">
                                        <div className="mb-1.5 flex items-center gap-2">
                                            {r.name && <Avatar name={r.name} size={22} />}
                                            <span className="truncate text-[13.5px] font-medium">{r.name ?? t('dash.unassigned')}</span>
                                        </div>
                                        <div className="h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
                                            <div className="h-full rounded-full bg-pencil transition-[width] duration-700" style={{ width: `${(r.value / top) * 100}%` }} />
                                        </div>
                                    </div>
                                    <span className="text-end text-[13px] tabular-nums text-muted">
                                        {compactMoney(r.value)}
                                        <span className="ms-1 text-faint">· {number(r.count)}</span>
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}
                </Card>
            </Reveal>
        </div>
    );
}
