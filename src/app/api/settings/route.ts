import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/session";
import {
  companySettingsSchema,
  currencySettingsSchema,
  generalSettingsSchema,
  integrationUpdateSchema,
  invoiceSettingsSchema,
  notificationSettingsSchema,
  settingsPayloadSchema,
} from "@/lib/validation/settings";
import {
  getAllSettings,
  saveIntegrationConfig,
  saveSystemSection,
} from "@/lib/services/settings.service";
import { recordAuditLog } from "@/lib/services/audit.service";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const settings = await getAllSettings();
    return NextResponse.json({ ok: true, settings });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json(
      { error: "Unable to load settings." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body?.provider) {
      const parsed = integrationUpdateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid integration data." },
          { status: 400 }
        );
      }

      await saveIntegrationConfig(parsed.data);
      await recordAuditLog({
        adminId: session.sub !== "env-admin" ? session.sub : null,
        action: "settings.integration_updated",
        entity: "IntegrationSetting",
        entityId: parsed.data.provider,
      });

      return NextResponse.json({ ok: true });
    }

    const parsed = settingsPayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings payload." },
        { status: 400 }
      );
    }

    const schemaMap = {
      general: generalSettingsSchema,
      company: companySettingsSchema,
      currency: currencySettingsSchema,
      invoice: invoiceSettingsSchema,
      notifications: notificationSettingsSchema,
    };

    const validated = schemaMap[parsed.data.section].safeParse(
      parsed.data.data
    );
    if (!validated.success) {
      return NextResponse.json(
        { error: validated.error.issues[0]?.message ?? "Invalid fields." },
        { status: 400 }
      );
    }

    await saveSystemSection(
      parsed.data.section,
      validated.data as Record<string, unknown>
    );

    await recordAuditLog({
      adminId: session.sub !== "env-admin" ? session.sub : null,
      action: `settings.${parsed.data.section}_updated`,
      entity: "SystemSetting",
      entityId: `crm.${parsed.data.section}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/settings error:", err);
    return NextResponse.json(
      { error: "Unable to save settings." },
      { status: 500 }
    );
  }
}
