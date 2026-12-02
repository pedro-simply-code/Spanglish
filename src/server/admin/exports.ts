import { sql } from "drizzle-orm";
import { aiCostReport } from "@/server/ai/cost-report";
import { rowsOf } from "@/server/credits/credits";
import { db } from "@/server/db";
import { monthRange, toCsv } from "@/lib/csv";

export { csvCell, monthRange, toCsv } from "@/lib/csv";

/*
 * Month exports for the accountant (CSV, UTF-8 with BOM so Excel reads
 * accents). Amounts in USD with two decimals; dates in UTC (ISO 8601).
 */

export const EXPORT_KINDS = ["orders", "teacher-pay", "ai-costs"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

const usd = (cents: number | string) => (Number(cents) / 100).toFixed(2);
const iso = (value: Date | string | null) => (value ? new Date(value).toISOString() : "");

export async function buildExport(kind: ExportKind, month: string | null) {
  const { start, end, label } = monthRange(month);

  if (kind === "orders") {
    const result = await db.execute(sql`
      SELECT 'classes' AS product, o.id, o.created_at, o.status, o.provider, o.provider_ref,
        u.name, u.email, o.class_type AS detail, o.duration_minutes, o.credits, o.total_cents, o.currency
      FROM orders o JOIN users u ON u.id = o.buyer_user_id
      WHERE o.created_at >= ${start} AND o.created_at < ${end}
      UNION ALL
      SELECT 'ai-credits', a.id, a.created_at, a.status, a.provider, a.provider_ref,
        u.name, u.email, a.pack_id, NULL, a.credits, a.total_cents, a.currency
      FROM ai_credit_orders a JOIN users u ON u.id = a.buyer_user_id
      WHERE a.created_at >= ${start} AND a.created_at < ${end}
      ORDER BY 3
    `);
    const rows = rowsOf<Record<string, string | number | null>>(result);
    return {
      filename: `spanglish-orders-${label}.csv`,
      csv: toCsv(
        ["date", "product", "order_id", "status", "provider", "provider_ref", "buyer", "email", "detail", "minutes", "credits", "total_usd", "currency"],
        rows.map((row) => [
          iso(row.created_at as string),
          row.product,
          row.id,
          row.status,
          row.provider,
          row.provider_ref,
          row.name,
          row.email,
          row.detail,
          row.duration_minutes,
          row.credits,
          usd(row.total_cents ?? 0),
          row.currency,
        ]),
      ),
    };
  }

  if (kind === "teacher-pay") {
    const result = await db.execute(sql`
      SELECT e.class_ended_at, e.id, u.name, u.email, cs.topic, e.class_type, e.duration_minutes,
        e.base_cents, e.level, e.level_percent, e.amount_cents, e.payout_batch_id, pb.status AS batch_status
      FROM teacher_earnings e
      JOIN users u ON u.id = e.teacher_id
      LEFT JOIN class_sessions cs ON cs.id = e.session_id
      LEFT JOIN payout_batches pb ON pb.id = e.payout_batch_id
      WHERE e.class_ended_at >= ${start} AND e.class_ended_at < ${end}
      ORDER BY e.class_ended_at
    `);
    const rows = rowsOf<Record<string, string | number | null>>(result);
    return {
      filename: `spanglish-teacher-pay-${label}.csv`,
      csv: toCsv(
        ["class_ended", "earning_id", "teacher", "email", "class", "type", "minutes", "credit_value_usd", "level", "teacher_percent", "teacher_pay_usd", "payout_batch", "batch_status"],
        rows.map((row) => [
          iso(row.class_ended_at as string),
          row.id,
          row.name,
          row.email,
          row.topic,
          row.class_type,
          row.duration_minutes,
          usd(row.base_cents ?? 0),
          row.level,
          row.level_percent,
          usd(row.amount_cents ?? 0),
          row.payout_batch_id,
          row.batch_status ?? "not batched",
        ]),
      ),
    };
  }

  // AI costs: the month-by-month report (12 months), Claude cost vs AI credit sales.
  const months = await aiCostReport(12);
  return {
    filename: `spanglish-ai-costs-${label}.csv`,
    csv: toCsv(
      ["month", "free_conversations", "paid_conversations", "free_cost_usd", "paid_cost_usd", "summary_cost_usd", "ai_credit_sales_usd", "card_fees_usd", "margin_usd"],
      months.map((row) => [
        row.month,
        row.freeConversations,
        row.paidConversations,
        usd(row.freeCostCents),
        usd(row.paidCostCents),
        usd(row.summaryCostCents),
        usd(row.revenueCents),
        usd(row.feeCents),
        usd(row.marginCents),
      ]),
    ),
  };
}
