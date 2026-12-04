import { Download, FileUp, TriangleAlert, Upload } from 'lucide-react';
import { motion } from 'motion/react';
import { useRef, useState } from 'react';
import { Drawer } from '@/components/Drawer';
import { useToast } from '@/components/Toast';
import { Button, cx } from '@/components/ui';
import { download, uploadCsv, type ImportReport } from '@/lib/api';
import { useFieldDefs } from '@/components/kit/customfields';
import { useI18n } from '@/lib/i18n';

type Kind = 'contacts' | 'companies';

const columns: Record<Kind, string> = {
    contacts: 'first_name, last_name, email, phone, job_title, lead_source, status, company_name, notes, owner_email',
    companies: 'name, domain, industry, employees, phone, city, country, notes, owner_email',
};

export function CsvTools({ kind, onImported, canImport }: { kind: Kind; onImported: () => void; canImport: boolean }) {
    const { t, number } = useI18n();
    const toast = useToast();
    const custom = useFieldDefs('/' + kind).map((d) => d.key);
    const input = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [over, setOver] = useState(false);
    const [report, setReport] = useState<ImportReport | null>(null);
    const [error, setError] = useState<string | null>(null);

    const close = () => {
        setOpen(false);
        setFile(null);
        setReport(null);
        setError(null);
    };

    const exportCsv = async () => {
        setExporting(true);
        try {
            await download(`/${kind}/export`, `midad-${kind}-${new Date().toISOString().slice(0, 10)}.csv`);
        } catch {
            toast(t('common.error'), 'bad');
        } finally {
            setExporting(false);
        }
    };

    const send = async () => {
        if (!file) return;
        setBusy(true);
        setError(null);
        try {
            const result = await uploadCsv(`/${kind}/import`, file);
            setReport(result);
            if (result.created + result.updated > 0) onImported();
        } catch (e) {
            setError(e instanceof Error ? e.message : t('common.error'));
        } finally {
            setBusy(false);
        }
    };

    const pick = (f: File | undefined) => {
        if (!f) return;
        setFile(f);
        setReport(null);
        setError(null);
    };

    return (
        <>
            <Button variant="soft" onClick={exportCsv} busy={exporting}>
                <Download size={16} />
                {t('csv.export')}
            </Button>
            {canImport && (
                <Button variant="soft" onClick={() => setOpen(true)}>
                    <Upload size={16} />
                    {t('csv.import')}
                </Button>
            )}
            <Drawer open={open} title={t(`csv.import.${kind}`)} onClose={close}>
                <div className="space-y-5">
                    <p className="text-[13px] leading-relaxed text-muted">{t('csv.hint')}</p>
                    <p className="rounded-lg bg-ink/[0.04] px-3 py-2 text-xs text-muted" dir="ltr">
                        {columns[kind]}
                    </p>
                    {custom.length > 0 && <p className="text-xs text-muted">{t('custom.csvColumns').replace('{list}', custom.join(', '))}</p>}
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setOver(true);
                        }}
                        onDragLeave={() => setOver(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setOver(false);
                            pick(e.dataTransfer.files[0]);
                        }}
                        className={cx(
                            'grid place-items-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors',
                            over ? 'border-ink bg-ink/[0.04]' : 'border-line-strong',
                        )}
                    >
                        <FileUp size={26} className="mb-2 text-muted" />
                        <p className="text-sm font-medium" dir="auto">
                            {file ? file.name : t('csv.drop')}
                        </p>
                        <button type="button" onClick={() => input.current?.click()} className="focus-ring mt-2 rounded text-[13px] text-ink underline underline-offset-2">
                            {t('csv.choose')}
                        </button>
                        <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
                    </div>
                    {error && <p className="rounded-lg bg-clay/10 px-3 py-2 text-sm text-clay">{error}</p>}
                    {report && (
                        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                            <div className="grid grid-cols-3 gap-2 text-center">
                                {(
                                    [
                                        ['created', report.created, 'text-moss'],
                                        ['updated', report.updated, 'text-ink'],
                                        ['skipped', report.skipped, report.skipped ? 'text-clay' : 'text-ink'],
                                    ] as const
                                ).map(([key, value, tone]) => (
                                    <div key={key} className="rounded-xl border border-line bg-card px-2 py-3">
                                        <p className={cx('text-2xl font-semibold', tone)}>{number(value)}</p>
                                        <p className="mt-0.5 text-xs text-muted">{t(`csv.${key}`)}</p>
                                    </div>
                                ))}
                            </div>
                            {report.errors.length > 0 && (
                                <div className="rounded-xl border border-clay/30 bg-clay/[0.05]">
                                    <p className="flex items-center gap-2 border-b border-clay/20 px-3 py-2 text-[13px] font-medium text-clay">
                                        <TriangleAlert size={15} />
                                        {t('csv.errors')}
                                    </p>
                                    <ul className="max-h-64 divide-y divide-clay/15 overflow-y-auto text-[13px]">
                                        {report.errors.map((e, i) => (
                                            <li key={i} className="flex gap-3 px-3 py-2">
                                                <span className="shrink-0 font-medium text-clay">
                                                    {t('csv.row')} {number(e.row)}
                                                </span>
                                                <span className="text-ink/80">{e.message}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}
                        </motion.div>
                    )}
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="ghost" onClick={close}>
                            {report ? t('csv.done') : t('common.cancel')}
                        </Button>
                        {!report && (
                            <Button onClick={send} busy={busy} disabled={!file}>
                                {busy ? t('csv.importing') : t('csv.import')}
                            </Button>
                        )}
                    </div>
                </div>
            </Drawer>
        </>
    );
}
