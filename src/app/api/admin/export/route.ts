import { connection } from "next/server";
import { hasRole } from "@/lib/auth-roles";
import { recordAuditEvent } from "@/server/audit/audit-log";
import { apiError, requireApiActor } from "@/server/api/http";
import { buildExport, EXPORT_KINDS, type ExportKind } from "@/server/admin/exports";

/**
 * CSV for the accountant: GET /api/admin/export?kind=orders|teacher-pay|ai-costs&month=YYYY-MM
 * Admin only; every download is written to the audit log (it contains e-mails).
 */
export async function GET(request: Request) {
  await connection();
  const guard = await requireApiActor();
  if (guard.response) return guard.response;
  if (!hasRole(guard.actor.roles, "admin")) return apiError(403, "FORBIDDEN", "Only the admin can export.");
  const params = new URL(request.url).searchParams;
  const kind = params.get("kind") as ExportKind;
  if (!EXPORT_KINDS.includes(kind)) return apiError(400, "INVALID_KIND", "Unknown export.");
  const file = await buildExport(kind, params.get("month"));
  await recordAuditEvent({
    action: "finance.exported",
    actorUserId: guard.actor.userId,
    targetType: "export",
    targetId: file.filename,
    metadata: { kind, month: params.get("month") },
  });
  return new Response(file.csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
