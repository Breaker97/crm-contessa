import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { submitWhatsAppTemplateById } from "@/lib/services/communications.service";
import { recordAuditLog } from "@/lib/services/audit.service";
import { z } from "zod";

const submitSchema = z.object({
  templateId: z.string().min(1, "Template ID is required"),
});

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        { status: 400 }
      );
    }

    const result = await submitWhatsAppTemplateById(parsed.data.templateId);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: "whatsapp_template.submitted_to_meta",
      entity: "WhatsAppTemplate",
      entityId: parsed.data.templateId,
      metadata: {
        ok: result.ok,
        status: result.status ?? null,
        error: result.error ?? null,
      },
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error ?? "Meta template submission failed." },
        { status: 400 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to submit WhatsApp template.",
      },
      { status: 400 }
    );
  }
}
