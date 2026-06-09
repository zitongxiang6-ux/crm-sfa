"use client";

import { Check, Loader2, Send, Sparkles } from "lucide-react";
import { useParams } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

type ApiResponse<T> = {
  data: T;
  meta: { request_id: string };
};

type EventRow = {
  id: string;
  name: string;
  city?: string | null;
  venue?: string | null;
  start_date?: string | null;
  end_date?: string | null;
};

type LeadFormState = {
  name: string;
  phone: string;
  company_name: string;
  company_address: string;
  has_project: boolean;
  project_name: string;
  project_address: string;
  contractor_name: string;
  budget_amount: string;
};

const initialForm: LeadFormState = {
  name: "",
  phone: "",
  company_name: "",
  company_address: "",
  has_project: false,
  project_name: "",
  project_address: "",
  contractor_name: "",
  budget_amount: "",
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `HTTP ${response.status}`);
  }
  const payload = (await response.json()) as ApiResponse<T>;
  return payload.data;
}

function leadPayload(form: LeadFormState) {
  return {
    ...form,
    budget_amount: form.budget_amount ? Number(form.budget_amount) : null,
    project_name: form.project_name || null,
    project_address: form.project_address || null,
    contractor_name: form.contractor_name || null,
  };
}

export default function ScanLeadPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const [event, setEvent] = useState<EventRow | null>(null);
  const [form, setForm] = useState<LeadFormState>(initialForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadEvent() {
      setLoading(true);
      setError(null);
      try {
        const data = await request<EventRow>(`/api/v1/public/exhibition-events/${eventId}`);
        setEvent(data);
      } catch (nextError) {
        setError(nextError instanceof Error ? nextError.message : "展会不存在");
      } finally {
        setLoading(false);
      }
    }
    loadEvent();
  }, [eventId]);

  async function submitLead(eventSubmit: FormEvent<HTMLFormElement>) {
    eventSubmit.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await request(`/api/v1/public/exhibition-events/${eventId}/scan-leads`, {
        method: "POST",
        body: JSON.stringify(leadPayload(form)),
      });
      setSubmitted(true);
      setForm(initialForm);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "提交失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="scan-shell">
      <section className="scan-panel">
        <div className="scan-brand">
          <Sparkles size={20} />
          <span>AI CRM</span>
        </div>

        {loading ? (
          <div className="scan-loading">
            <Loader2 className="spin" size={22} />
          </div>
        ) : null}

        {!loading && event ? (
          <>
            <header className="scan-header">
              <p>{event.city || "展会活动"}</p>
              <h1>{event.name}</h1>
              <span>{event.venue || "智能家居项目需求登记"}</span>
            </header>

            {submitted ? (
              <div className="scan-success">
                <Check size={28} />
                <h2>提交成功</h2>
                <p>业务经理会根据客户所在地跟进。</p>
                <button type="button" onClick={() => setSubmitted(false)}>
                  继续提交
                </button>
              </div>
            ) : (
              <form className="h5-form" onSubmit={submitLead}>
                <Field label="姓名" value={form.name} onChange={(name) => setForm({ ...form, name })} required />
                <Field label="联系电话" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} required />
                <Field
                  label="公司名称"
                  value={form.company_name}
                  onChange={(company_name) => setForm({ ...form, company_name })}
                  required
                />
                <Field
                  label="公司地址"
                  value={form.company_address}
                  onChange={(company_address) => setForm({ ...form, company_address })}
                  required
                />
                <label className="toggle-field">
                  <input
                    type="checkbox"
                    checked={form.has_project}
                    onChange={(inputEvent) => setForm({ ...form, has_project: inputEvent.target.checked })}
                  />
                  <span>有明确项目</span>
                </label>
                <Field label="项目名称" value={form.project_name} onChange={(project_name) => setForm({ ...form, project_name })} />
                <Field label="项目地址" value={form.project_address} onChange={(project_address) => setForm({ ...form, project_address })} />
                <Field label="承办方名称" value={form.contractor_name} onChange={(contractor_name) => setForm({ ...form, contractor_name })} />
                <Field label="预算金额" value={form.budget_amount} onChange={(budget_amount) => setForm({ ...form, budget_amount })} />
                <button className="primary-action full-width" type="submit" disabled={saving}>
                  {saving ? <Loader2 className="spin" size={16} /> : <Send size={16} />}
                  提交
                </button>
              </form>
            )}
          </>
        ) : null}

        {error ? <div className="notice error">{error}</div> : null}
      </section>
    </main>
  );
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
