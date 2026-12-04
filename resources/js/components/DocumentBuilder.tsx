import { Plus, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState, type FormEvent } from "react";
import { Lookup } from "@/components/Lookup";
import { useCustomForm } from "@/components/kit/customfields";
import { useToast } from "@/components/Toast";
import { Button, cx } from "@/components/ui";
import { ApiError, api, useApi, type Paginator } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { DocItem, Invoice, Product, Quote } from "@/lib/types";

type Line = {
  key: number;
  product_id: number | null;
  description: string;
  quantity: string;
  price: string;
};

const input =
  "focus-ring h-11 w-full rounded-lg border border-control bg-card px-3 text-sm transition placeholder:text-faint hover:border-ink/40 focus:border-ink";
const currencies = ["EGP", "USD", "EUR", "SAR", "AED"];

const toCents = (v: string) => Math.round((Number(v) || 0) * 100);
const toPrice = (cents: number) => String(cents / 100);
let seq = 0;
const blank = (): Line => ({
  key: ++seq,
  product_id: null,
  description: "",
  quantity: "1",
  price: "",
});

export function DocumentBuilder({
  kind,
  record,
  onDone,
  onCancel,
}: {
  kind: "quotes" | "invoices";
  record?: Quote | Invoice | null;
  onDone: (saved: { id: number }) => void;
  onCancel: () => void;
}) {
  const { t, money } = useI18n();
  const toast = useToast();
  const custom = useCustomForm(`/${kind}`, record);
  const products = useApi<Paginator<Product>>("/products?active=true");
  const catalog = products.data?.data ?? [];
  const quote = kind === "quotes";

  const [companyId, setCompanyId] = useState<number | null>(
    record?.company_id ?? null,
  );
  const [contactId, setContactId] = useState<number | null>(
    record?.contact_id ?? null,
  );
  const [currency, setCurrency] = useState(record?.currency ?? "EGP");
  const [date, setDate] = useState(
    (
      (quote
        ? (record as Quote | undefined)?.valid_until
        : (record as Invoice | undefined)?.due_on) ?? ""
    ).slice(0, 10),
  );
  const [notes, setNotes] = useState(record?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(() =>
    record?.items?.length
      ? record.items.map((i: DocItem) => ({
          key: ++seq,
          product_id: i.product_id,
          description: i.description,
          quantity: String(i.quantity),
          price: toPrice(i.unit_price_cents),
        }))
      : [blank()],
  );
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);

  const total = useMemo(
    () =>
      lines.reduce(
        (sum, l) => sum + (Number(l.quantity) || 0) * toCents(l.price),
        0,
      ),
    [lines],
  );

  const patch = (key: number, change: Partial<Line>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...change } : l)));

  const choose = (key: number, value: string) => {
    if (!value) return patch(key, { product_id: null });
    const p = catalog.find((c) => c.id === Number(value));
    if (p)
      patch(key, {
        product_id: p.id,
        description: p.name,
        price: toPrice(p.price_cents),
      });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const customPayload = custom.collect();
    if (!customPayload) return;
    setBusy(true);
    setErrors({});
    const body = {
      ...customPayload,
      company_id: companyId,
      contact_id: contactId,
      currency,
      [quote ? "valid_until" : "due_on"]: date || null,
      notes: notes || null,
      items: lines
        .filter(
          (l) =>
            l.description.trim() !== "" ||
            l.price !== "" ||
            l.product_id !== null,
        )
        .map((l) => ({
          product_id: l.product_id,
          description: l.description,
          quantity: Math.trunc(Number(l.quantity) || 0),
          unit_price_cents: toCents(l.price),
        })),
    };
    try {
      const saved = await api<{ data: { id: number } }>(
        record ? "PATCH" : "POST",
        record ? `/${kind}/${record.id}` : `/${kind}`,
        body,
      );
      toast(t("common.saved"));
      onDone(saved.data);
    } catch (error) {
      if (error instanceof ApiError && error.status === 422) {
        setErrors(error.errors);
        custom.showServerErrors(error.errors);
        if (Object.keys(error.errors).length === 0) toast(error.message, "bad");
      } else toast(t("common.error"), "bad");
    } finally {
      setBusy(false);
    }
  };

  const itemError = Object.entries(errors).find(([k]) =>
    k.startsWith("items"),
  )?.[1]?.[0];

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div className="grid grid-cols-2 gap-4">
        <label className="col-span-2 block sm:col-span-1">
          <span className="mb-1.5 block text-[13px] font-medium text-ink/80">
            {t("doc.company")}
          </span>
          <Lookup
            resource="companies"
            value={companyId}
            initial={record?.company?.name ?? null}
            onChange={setCompanyId}
            invalid={!!errors.company_id}
          />
          {errors.company_id && (
            <span className="mt-1.5 block text-xs text-clay">
              {errors.company_id[0]}
            </span>
          )}
        </label>
        <label className="col-span-2 block sm:col-span-1">
          <span className="mb-1.5 block text-[13px] font-medium text-ink/80">
            {t("doc.contact")}
          </span>
          <Lookup
            resource="contacts"
            value={contactId}
            initial={
              record?.contact
                ? `${record.contact.first_name} ${record.contact.last_name}`
                : null
            }
            onChange={setContactId}
            invalid={!!errors.contact_id}
          />
        </label>
        <label className="col-span-1 block">
          <span className="mb-1.5 block text-[13px] font-medium text-ink/80">
            {t("doc.currency")}
          </span>
          <select
            className={input}
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="col-span-1 block">
          <span className="mb-1.5 block text-[13px] font-medium text-ink/80">
            {quote ? t("quotes.validUntil") : t("invoices.dueOn")}
          </span>
          <input
            type="date"
            className={input}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-ink/80">
          {t("doc.items")}
        </p>
        <div className="space-y-3">
          <AnimatePresence initial={false}>
            {lines.map((l) => (
              <motion.div
                key={l.key}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="rounded-xl border border-line bg-paper/60 p-3">
                  <div className="grid grid-cols-6 gap-2">
                    <select
                      className={cx(input, "col-span-6 h-10 sm:col-span-2")}
                      value={l.product_id ?? ""}
                      onChange={(e) => choose(l.key, e.target.value)}
                      aria-label={t("doc.product")}
                    >
                      <option value="">{t("doc.custom")}</option>
                      {catalog.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <input
                      className={cx(input, "col-span-6 h-10 sm:col-span-4")}
                      placeholder={t("doc.description")}
                      value={l.description}
                      onChange={(e) =>
                        patch(l.key, { description: e.target.value })
                      }
                    />
                    <input
                      className={cx(input, "col-span-2 h-10")}
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      aria-label={t("doc.qty")}
                      placeholder={t("doc.qty")}
                      value={l.quantity}
                      onChange={(e) =>
                        patch(l.key, { quantity: e.target.value })
                      }
                    />
                    <input
                      className={cx(input, "col-span-3 h-10")}
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      dir="ltr"
                      aria-label={t("doc.unit")}
                      placeholder={t("doc.unit")}
                      value={l.price}
                      onChange={(e) => patch(l.key, { price: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setLines((ls) =>
                          ls.length > 1
                            ? ls.filter((x) => x.key !== l.key)
                            : [blank()],
                        )
                      }
                      aria-label={t("common.delete")}
                      className="focus-ring col-span-1 grid h-10 place-items-center rounded-lg text-muted transition hover:bg-clay/10 hover:text-clay"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <p className="mt-2 text-end text-xs text-muted">
                    {t("doc.amount")}:{" "}
                    <span className="font-medium text-ink">
                      {money(
                        Math.round(
                          (Number(l.quantity) || 0) * toCents(l.price),
                        ),
                        currency,
                      )}
                    </span>
                  </p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        {itemError && <p className="mt-2 text-xs text-clay">{itemError}</p>}
        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, blank()])}
          className="focus-ring mt-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-ink transition hover:bg-ink/5"
        >
          <Plus size={15} />
          {t("doc.addItem")}
        </button>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-[13px] font-medium text-ink/80">
          {t("doc.notes")}
        </span>
        <textarea
          rows={3}
          className={cx(input, "h-auto py-2.5")}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>

      {custom.section && <div className="grid grid-cols-2 gap-4">{custom.section}</div>}

      <div className="flex items-center justify-between rounded-xl bg-graphite px-4 py-3 text-cream">
        <span className="text-sm text-night-faint">{t("doc.total")}</span>
        <motion.span
          key={total}
          initial={{ opacity: 0.4, y: -3 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-xl font-semibold"
        >
          {money(total, currency)}
        </motion.span>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" busy={busy}>
          {busy ? t("common.saving") : t("common.save")}
        </Button>
      </div>
    </form>
  );
}
