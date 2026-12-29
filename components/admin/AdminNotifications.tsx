"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api, errorMessage } from "@/lib/api";
import { ROLES } from "@/lib/admin";
import { humanize } from "@/lib/registration";
import { PageLoader, Spinner } from "../Spinner";
import { Details, StatusPill } from "./ui";

interface EmailSettings {
  enabled: boolean;
  configured: boolean;
  provider?: string;
  apiUrl?: string;
  domain?: string;
  fromEmail?: string;
  fromName?: string;
  adminRecipients?: string[];
  customerStatusTemplateId?: string;
  customerDeliveredTemplateId?: string;
  adminStatusTemplateId?: string;
  adminDeliveredTemplateId?: string;
}

interface PushSettings {
  enabled: boolean;
  ready: boolean;
  riderRequestRadiusKm?: number;
  maxRidersPerRequest?: number;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function EmailCard({ settings }: { settings: EmailSettings | null }) {
  const [email, setEmail] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [delivered, setDelivered] = useState(false);
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast.error("Enter a valid e-mail address.");
      return;
    }
    setSending(true);
    try {
      const res = await api<{ accepted: boolean; email: string; templateId?: string }>("/v1/admin/notifications/email/test", {
        method: "POST",
        body: { email: email.trim(), templateId: templateId.trim() || undefined, delivered },
      });
      if (res.accepted) toast.success(`Test e-mail accepted for ${res.email}${res.templateId ? ` (${res.templateId})` : ""}`);
      else toast.error("The provider did not accept the e-mail.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-gray-900">Order e-mails (MSG91)</h2>
        {settings && (
          <div className="flex gap-2">
            <StatusPill status={settings.enabled ? "ACTIVE" : "DISABLED"} />
            <StatusPill status={settings.configured ? "VERIFIED" : "PENDING"} />
          </div>
        )}
      </div>
      {settings ? (
        <Details
          items={[
            ["Enabled", settings.enabled ? "Yes" : "No"],
            ["Configured", settings.configured ? "Yes" : "No - missing auth key, domain, sender or templates"],
            ["Provider", settings.provider],
            ["Sender", [settings.fromName, settings.fromEmail].filter(Boolean).join(" ")],
            ["Domain", settings.domain],
            ["Admin recipients", settings.adminRecipients?.join(", ") || "None"],
            ["Customer status template", settings.customerStatusTemplateId],
            ["Customer delivered template", settings.customerDeliveredTemplateId],
            ["Admin status template", settings.adminStatusTemplateId],
            ["Admin delivered template", settings.adminDeliveredTemplateId],
          ]}
        />
      ) : (
        <p className="text-sm text-gray-500">Settings unavailable.</p>
      )}
      <form onSubmit={send} className="space-y-3 border-t border-gray-100 pt-4">
        <h3 className="font-semibold text-gray-900">Send a test order e-mail</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Recipient e-mail" className="input" aria-label="Recipient e-mail" maxLength={254} />
          <input value={templateId} onChange={(e) => setTemplateId(e.target.value)} placeholder="Template id (optional)" className="input" aria-label="Template id" maxLength={100} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={delivered} onChange={(e) => setDelivered(e.target.checked)} className="h-4 w-4 accent-blue-600" />
          Use the &quot;order delivered&quot; template
        </label>
        <button disabled={sending} className="btn-primary h-10 text-sm">
          {sending && <Spinner className="h-4 w-4" />} Send test e-mail
        </button>
      </form>
    </section>
  );
}

function PushCard({ settings }: { settings: PushSettings | null }) {
  const [target, setTarget] = useState<"role" | "users">("role");
  const [role, setRole] = useState("CUSTOMER");
  const [userIds, setUserIds] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const ids = userIds
      .split(/[\s,]+/)
      .map((x) => x.trim())
      .filter(Boolean);
    if (target === "users" && (!ids.length || ids.some((id) => !UUID.test(id)))) {
      toast.error("Enter one or more valid user ids (UUIDs).");
      return;
    }
    if (!title.trim() || !body.trim()) {
      toast.error("Title and message are required.");
      return;
    }
    if (target === "role" && !window.confirm(`Send this push to every ${humanize(role).toLowerCase()}?`)) return;
    setSending(true);
    try {
      const res = await api<{ devices: number }>("/v1/admin/notifications/push/send", {
        method: "POST",
        body: { title: title.trim(), body: body.trim(), ...(target === "role" ? { role } : { userIds: ids }) },
      });
      toast.success(`Sent to ${res.devices} device(s)`);
      setTitle("");
      setBody("");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-gray-900">Push notifications (Firebase)</h2>
        {settings && <StatusPill status={settings.enabled && settings.ready ? "ACTIVE" : "DISABLED"} />}
      </div>
      {settings ? (
        <Details
          items={[
            ["Enabled", settings.enabled ? "Yes" : "No"],
            ["Ready", settings.ready ? "Yes" : "No - service account missing or invalid"],
            ["Rider request radius", settings.riderRequestRadiusKm != null ? `${settings.riderRequestRadiusKm} km` : undefined],
            ["Max riders per request", settings.maxRidersPerRequest],
          ]}
        />
      ) : (
        <p className="text-sm text-gray-500">Settings unavailable.</p>
      )}
      <form onSubmit={send} className="space-y-3 border-t border-gray-100 pt-4">
        <h3 className="font-semibold text-gray-900">Send a custom push</h3>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" checked={target === "role"} onChange={() => setTarget("role")} className="accent-blue-600" /> Everyone with a role
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={target === "users"} onChange={() => setTarget("users")} className="accent-blue-600" /> Specific users
          </label>
        </div>
        {target === "role" ? (
          <select value={role} onChange={(e) => setRole(e.target.value)} className="input w-64" aria-label="Role">
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {humanize(r)}
              </option>
            ))}
          </select>
        ) : (
          <textarea
            value={userIds}
            onChange={(e) => setUserIds(e.target.value)}
            rows={2}
            placeholder="User ids, separated by commas or new lines"
            className="input h-auto py-2 font-mono text-xs"
            aria-label="User ids"
          />
        )}
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="Title" className="input" aria-label="Push title" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={3} placeholder="Message" className="input h-auto py-2" aria-label="Push message" />
        <button disabled={sending || (settings != null && !settings.enabled)} className="btn-primary h-10 text-sm">
          {sending && <Spinner className="h-4 w-4" />} Send push
        </button>
      </form>
    </section>
  );
}

export default function AdminNotifications() {
  const [loaded, setLoaded] = useState<{ email: EmailSettings | null; push: PushSettings | null } | null>(null);

  useEffect(() => {
    Promise.all([
      api<EmailSettings>("/v1/admin/notifications/email/settings").catch(() => null),
      api<PushSettings>("/v1/admin/notifications/push/settings").catch(() => null),
    ]).then(([email, push]) => setLoaded({ email, push }));
  }, []);

  if (!loaded) return <PageLoader />;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
      <div className="grid gap-5 xl:grid-cols-2">
        <EmailCard settings={loaded.email} />
        <PushCard settings={loaded.push} />
      </div>
    </div>
  );
}
