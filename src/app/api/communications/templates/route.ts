import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import { createTemplateSchema } from "@/lib/validation/communications";
import { createCommunicationTemplate } from "@/lib/services/communications.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template data." },
        { status: 400 }
      );
    }

    const template = await createCommunicationTemplate(parsed.data);

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: `communication.template_created`,
      entity:
        parsed.data.channel === "whatsapp"
          ? "WhatsAppTemplate"
          : "EmailTemplate",
      entityId: template.id,
    });

    return NextResponse.json({ ok: true, template }, { status: 201 });
  } catch (err) {
    const msg =
      err instanceof Error && err.message.includes("Unique constraint")
        ? "A template with this key already exists."
        : "Unable to create template.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
