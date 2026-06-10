"use client";

import {
  BadgeCheck,
  Bot,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardCheck,
  Copy,
  ExternalLink,
  Home as HomeIcon,
  Loader2,
  MessageCircle,
  PanelRightClose,
  Phone,
  Plus,
  RefreshCw,
  SendHorizontal,
  ShieldCheck,
  Sparkles,
  Target,
  TimerReset,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { QrSvg } from "./qr-code";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000";

type ApiResponse<T> = {
  data: T;
  meta: { request_id: string };
};

type Summary = {
  leads: number;
  assigned_leads: number;
  project_registrations: number;
  pending_reviews: number;
  approved_registrations: number;
  registration_pass_rate: number;
  potential_customers: number;
  opportunities: number;
  customers: number;
  pipeline_amount: number | null;
};

type EventRow = {
  id: string;
  name: string;
  city?: string | null;
  venue?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  qr_code_id?: string | null;
};

type Lead = {
  id: string;
  contact_name: string;
  contact_phone: string;
  company_name: string;
  company_address: string;
  has_project: boolean;
  project_name?: string | null;
  project_address?: string | null;
  contractor_name?: string | null;
  budget_amount?: string | number | null;
  ai_status: string;
  manual_status: string;
  quality_score?: string | number | null;
  owner_id?: string | null;
  assigned_at?: string | null;
  next_follow_up_at?: string | null;
};

type Registration = {
  id: string;
  lead_id?: string | null;
  project_name: string;
  project_address: string;
  contractor_name: string;
  status: string;
  budget_amount?: string | number | null;
  duplicate_check_result: {
    possible_duplicates?: Array<{ registration_id: string; status: string }>;
    recommendation?: string;
  };
  created_at?: string | null;
  submitted_at?: string | null;
  reviewed_at?: string | null;
};

type Opportunity = {
  id: string;
  name: string;
  stage: string;
  estimated_amount?: string | number | null;
  probability?: string | number | null;
  customer_id?: string | null;
  solution_confirmed?: boolean;
  quote_status?: string | null;
  contract_ready?: boolean;
};

type PotentialCustomer = {
  id: string;
  name: string;
  project_name?: string | null;
  reason?: string | null;
  status: string;
};

type Customer = {
  id: string;
  name: string;
  cooperation_status: string;
  company_address?: string | null;
};

type WorkspaceTab = "workbench" | "events" | "leads" | "registrations" | "opportunities" | "customers";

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

type EventFormState = {
  name: string;
  city: string;
  venue: string;
  start_date: string;
  end_date: string;
};

type AiMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

const menuItems: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
  { id: "workbench", label: "首页", icon: <HomeIcon size={18} /> },
  { id: "events", label: "展会活动管理", icon: <CalendarDays size={18} /> },
  { id: "leads", label: "线索池", icon: <Users size={18} /> },
  { id: "opportunities", label: "商机池", icon: <BadgeCheck size={18} /> },
  { id: "customers", label: "客户池", icon: <Building2 size={18} /> },
  { id: "registrations", label: "项目管理", icon: <BriefcaseBusiness size={18} /> },
];

const initialSummary: Summary = {
  leads: 0,
  assigned_leads: 0,
  project_registrations: 0,
  pending_reviews: 0,
  approved_registrations: 0,
  registration_pass_rate: 0,
  potential_customers: 0,
  opportunities: 0,
  customers: 0,
  pipeline_amount: 0,
};

const initialLeadForm: LeadFormState = {
  name: "张明",
  phone: "13800138000",
  company_name: "杭州星河置业有限公司",
  company_address: "浙江省杭州市滨江区",
  has_project: true,
  project_name: "星河未来社区智能家居项目",
  project_address: "浙江省杭州市滨江区江南大道 1888 号",
  contractor_name: "杭州星河置业有限公司",
  budget_amount: "860000",
};

const initialEventForm: EventFormState = {
  name: "2026 智能家居渠道展",
  city: "杭州",
  venue: "杭州国际博览中心",
  start_date: "",
  end_date: "",
};

const opportunityStages = [
  { id: "registration_approved", label: "报备通过", probability: 20 },
  { id: "needs_confirmed", label: "需求确认", probability: 30 },
  { id: "solution_design", label: "方案设计", probability: 45 },
  { id: "solution_confirmed", label: "方案明确", probability: 60 },
  { id: "quoted", label: "已报价", probability: 70 },
  { id: "negotiating", label: "谈判中", probability: 80 },
  { id: "contract_ready", label: "合同准备", probability: 90 },
];

const legacyStageMap: Record<string, string> = {
  solution_confirming: "needs_confirmed",
};

const prdRuleCards = [
  { icon: <Target size={16} />, title: "首批 ICP", value: "区域智能家居集成商/渠道商" },
  { icon: <TimerReset size={16} />, title: "跟进 SLA", value: "扫码线索 24h，项目线索 3 天，潜客 7 天" },
  { icon: <ShieldCheck size={16} />, title: "报备保护", value: "通过后默认 180 天，15 天前预警" },
  { icon: <Users size={16} />, title: "角色边界", value: "销售主管督办，销售管理部审核" },
];

function formatMoney(value?: string | number | null) {
  const numberValue = Number(value ?? 0);
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(numberValue) ? numberValue : 0);
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    new: "新线索",
    project_identified: "识别到项目",
    needs_project_details: "待补项目",
    converted_to_opportunity: "已转商机",
    potential_customer: "潜在客户",
    customer: "合作客户",
    draft: "草稿",
    submitted: "待审核",
    approved: "已通过",
    rejected: "已驳回",
    needs_more_info: "待补充",
    registration_approved: "报备通过",
    needs_confirmed: "需求确认",
    solution_design: "方案设计",
    solution_confirmed: "方案明确",
    quoted: "已报价",
    negotiating: "谈判中",
    contract_ready: "合同准备",
    solution_confirming: "需求确认",
    won: "已成单",
    nurturing: "持续维护",
    active: "有效",
  };
  return map[status] ?? status;
}

function normalizedOpportunityStage(stage: string) {
  return legacyStageMap[stage] ?? stage;
}

function opportunityStageIndex(stage: string) {
  const normalizedStage = normalizedOpportunityStage(stage);
  return Math.max(0, opportunityStages.findIndex((item) => item.id === normalizedStage));
}

function nextOpportunityStage(stage: string) {
  const nextIndex = opportunityStageIndex(stage) + 1;
  return opportunityStages[nextIndex]?.id ?? null;
}

function addDays(value: string, days: number) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  date.setDate(date.getDate() + days);
  return date;
}

function formatDate(value?: string | null) {
  if (!value) {
    return "未记录";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "未记录";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function daysBetween(from: Date, to: Date) {
  return Math.ceil((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

function leadSlaInfo(lead: Lead) {
  const base = lead.next_follow_up_at || lead.assigned_at;
  if (!base) {
    return { label: "待分配", tone: "amber" };
  }
  const dueAt = lead.next_follow_up_at ? new Date(lead.next_follow_up_at) : addDays(base, lead.has_project ? 3 : 1);
  if (!dueAt) {
    return { label: "SLA 未记录", tone: "amber" };
  }
  const daysLeft = daysBetween(new Date(), dueAt);
  if (daysLeft < 0) {
    return { label: `跟进超时 ${Math.abs(daysLeft)} 天`, tone: "red" };
  }
  if (daysLeft === 0) {
    return { label: "今日需跟进", tone: "amber" };
  }
  return { label: `${lead.has_project ? "项目线索" : "首触"} ${daysLeft} 天内`, tone: "green" };
}

function registrationSlaInfo(registration: Registration) {
  if (registration.status === "approved" && registration.reviewed_at) {
    const expireAt = addDays(registration.reviewed_at, 180);
    if (!expireAt) {
      return { label: "保护期 180 天", tone: "green" };
    }
    const daysLeft = daysBetween(new Date(), expireAt);
    if (daysLeft <= 15) {
      return { label: `保护期剩 ${Math.max(daysLeft, 0)} 天`, tone: "amber" };
    }
    return { label: `保护期至 ${formatDate(expireAt.toISOString())}`, tone: "green" };
  }
  const submittedAt = registration.submitted_at || registration.created_at;
  if (registration.status === "submitted" && submittedAt) {
    const dueAt = addDays(submittedAt, 3);
    if (!dueAt) {
      return { label: "审核 SLA 3 天", tone: "amber" };
    }
    const daysLeft = daysBetween(new Date(), dueAt);
    if (daysLeft < 0) {
      return { label: `审核超时 ${Math.abs(daysLeft)} 天`, tone: "red" };
    }
    return { label: `审核 SLA 剩 ${daysLeft} 天`, tone: daysLeft <= 1 ? "amber" : "green" };
  }
  if (registration.status === "needs_more_info") {
    return { label: "3 个工作日补资料", tone: "amber" };
  }
  return { label: "报备规则已记录", tone: "blue" };
}

function apiConnectionError(error: unknown) {
  if (error instanceof TypeError && error.message.toLowerCase().includes("fetch")) {
    return `API 服务不可达，请先启动后端：scripts\\start-api.cmd，并确认 ${API_BASE}/health 可访问。`;
  }
  return error instanceof Error ? error.message : "请求失败";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch (error) {
    throw new Error(apiConnectionError(error));
  }
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `HTTP ${response.status}`);
  }
  const payload = (await response.json()) as ApiResponse<T>;
  return payload.data;
}

function scanUrlFor(eventId: string) {
  const origin = typeof window === "undefined" ? "http://127.0.0.1:3000" : window.location.origin;
  return `${origin}/scan/${eventId}`;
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

export default function Home() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("workbench");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [summary, setSummary] = useState<Summary>(initialSummary);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [potentialCustomers, setPotentialCustomers] = useState<PotentialCustomer[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [manualLeadForm, setManualLeadForm] = useState<LeadFormState>(initialLeadForm);
  const [eventForm, setEventForm] = useState<EventFormState>(initialEventForm);
  const [aiOpen, setAiOpen] = useState(true);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "你好，我是 CRM AI 助手。你可以让我整理线索、生成跟进话术、解释报备查重或总结当前客户推进重点。",
    },
  ]);

  const urgentLeads = useMemo(
    () => leads.filter((lead) => lead.ai_status === "project_identified" || lead.has_project),
    [leads],
  );
  const pendingRegistrations = registrations.filter((item) => item.status === "submitted");
  const openOpportunities = opportunities.filter((item) => !item.customer_id);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      await request<{ default_event_id: string | null }>("/api/v1/dev/seed", { method: "POST" });
      const [summaryData, eventData, leadData, registrationData, opportunityData, potentialData, customerData] =
        await Promise.all([
          request<Summary>("/api/v1/dashboards/mvp-summary"),
          request<EventRow[]>("/api/v1/exhibition-events"),
          request<Lead[]>("/api/v1/leads"),
          request<Registration[]>("/api/v1/project-registrations"),
          request<Opportunity[]>("/api/v1/opportunities"),
          request<PotentialCustomer[]>("/api/v1/potential-customers"),
          request<Customer[]>("/api/v1/customers"),
        ]);
      setSummary(summaryData);
      setEvents(eventData);
      setLeads(leadData);
      setRegistrations(registrationData);
      setOpportunities(opportunityData);
      setPotentialCustomers(potentialData);
      setCustomers(customerData);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function createEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving("event");
    setError(null);
    try {
      await request<EventRow>("/api/v1/exhibition-events", {
        method: "POST",
        body: JSON.stringify({
          ...eventForm,
          start_date: eventForm.start_date || null,
          end_date: eventForm.end_date || null,
          qr_code_id: `expo-${Date.now()}`,
        }),
      });
      setEventForm(initialEventForm);
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "新增展会失败");
    } finally {
      setSaving(null);
    }
  }

  async function createManualLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving("manual-lead");
    setError(null);
    try {
      await request<Lead>("/api/v1/leads", {
        method: "POST",
        body: JSON.stringify(leadPayload(manualLeadForm)),
      });
      setManualLeadForm(initialLeadForm);
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "新增线索失败");
    } finally {
      setSaving(null);
    }
  }

  async function copyScanUrl(eventId: string) {
    await navigator.clipboard.writeText(scanUrlFor(eventId));
    setCopiedId(eventId);
    window.setTimeout(() => setCopiedId(null), 1600);
  }

  async function createFollowUp(lead: Lead) {
    setSaving(`follow-${lead.id}`);
    setError(null);
    try {
      await request(`/api/v1/leads/${lead.id}/follow-ups`, {
        method: "POST",
        body: JSON.stringify({
          channel: "phone",
          summary: `${lead.contact_name} 已确认项目线索，继续补齐方案和报备材料。`,
          next_action: "准备项目报备",
        }),
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "跟进失败");
    } finally {
      setSaving(null);
    }
  }

  async function createRegistration(lead: Lead) {
    setSaving(`registration-${lead.id}`);
    setError(null);
    try {
      const registration = await request<Registration>(`/api/v1/leads/${lead.id}/project-registrations`, {
        method: "POST",
        body: JSON.stringify({
          project_name: lead.project_name || `${lead.company_name}智能家居项目`,
          project_address: lead.project_address || lead.company_address,
          contractor_name: lead.contractor_name || lead.company_name,
          budget_amount: Number(lead.budget_amount ?? 0),
          solution_scope: "全屋智能控制、照明、窗帘、安防、能源管理",
        }),
      });
      await request(`/api/v1/project-registrations/${registration.id}/submit`, { method: "POST" });
      await refresh();
      setActiveTab("registrations");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "报备失败");
    } finally {
      setSaving(null);
    }
  }

  async function reviewRegistration(registration: Registration, decision: "approved" | "rejected") {
    setSaving(`review-${registration.id}`);
    setError(null);
    try {
      await request(`/api/v1/project-registrations/${registration.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision,
          comment: decision === "approved" ? "项目唯一，允许进入方案确认。" : "区域内已有相似报备，转潜客维护。",
        }),
      });
      await refresh();
      setActiveTab(decision === "approved" ? "opportunities" : "customers");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "审核失败");
    } finally {
      setSaving(null);
    }
  }

  async function convertToCustomer(opportunity: Opportunity) {
    setSaving(`customer-${opportunity.id}`);
    setError(null);
    try {
      await request(`/api/v1/opportunities/${opportunity.id}/convert-to-customer`, { method: "POST" });
      await refresh();
      setActiveTab("customers");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "转客户失败");
    } finally {
      setSaving(null);
    }
  }

  async function advanceOpportunityStage(opportunity: Opportunity) {
    const nextStage = nextOpportunityStage(opportunity.stage);
    if (!nextStage) {
      return;
    }
    setSaving(`stage-${opportunity.id}`);
    setError(null);
    try {
      await request(`/api/v1/opportunities/${opportunity.id}/change-stage`, {
        method: "POST",
        body: JSON.stringify({ stage: nextStage }),
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "推进商机阶段失败");
    } finally {
      setSaving(null);
    }
  }

  const aiAdvice = [
    urgentLeads.length > 0 ? `${urgentLeads.length} 条线索已具备项目特征，建议优先报备。` : "暂无高优先级项目线索。",
    pendingRegistrations.length > 0 ? `${pendingRegistrations.length} 个报备等待销售管理部审核。` : "报备审核队列为空。",
    openOpportunities.length > 0 ? `${openOpportunities.length} 个商机可推进合同准备。` : "暂无待推进商机。",
  ];

  function sendAiMessage(event?: FormEvent<HTMLFormElement>, suggestedPrompt?: string) {
    event?.preventDefault();
    const nextPrompt = (suggestedPrompt ?? aiPrompt).trim();
    if (!nextPrompt) {
      return;
    }

    const userMessage: AiMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: nextPrompt,
    };
    const assistantMessage: AiMessage = {
      id: `assistant-${Date.now()}`,
      role: "assistant",
      content: "已收到。当前先保留为前端占位回复，后续接入大模型后会在这里返回真实分析、建议和可执行动作。",
    };

    setAiMessages((messages) => [...messages, userMessage, assistantMessage]);
    setAiPrompt("");
    setAiOpen(true);
  }

  return (
    <main className="app-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <section className="shell">
        <header className="topbar">
        <div>
          <p className="eyebrow">智能家居行业</p>
          <h1>AI CRM 工作台</h1>
        </div>
        <div className="top-actions">
          <button className="secondary-action" type="button" onClick={() => setAiOpen(true)} aria-expanded={aiOpen}>
            <Sparkles size={16} />
            AI 助手
          </button>
          <button className="icon-button" onClick={refresh} disabled={loading} title="刷新数据">
            {loading ? <Loader2 className="spin" size={18} /> : <RefreshCw size={18} />}
          </button>
        </div>
        </header>

        {error ? <div className="notice error">{error}</div> : null}

      <div className={aiOpen ? "workspace" : "workspace ai-collapsed"}>
        <section className="primary-panel">
          {activeTab === "workbench" ? (
            <Workbench
              urgentLeads={urgentLeads}
              pendingRegistrations={pendingRegistrations}
              openOpportunities={openOpportunities}
              saving={saving}
              createFollowUp={createFollowUp}
              createRegistration={createRegistration}
              setActiveTab={setActiveTab}
            />
          ) : null}

          {activeTab === "events" ? (
            <EventManager
              events={events}
              form={eventForm}
              setForm={setEventForm}
              saving={saving}
              copiedId={copiedId}
              createEvent={createEvent}
              copyScanUrl={copyScanUrl}
            />
          ) : null}

          {activeTab === "leads" ? (
            <LeadList
              leads={leads}
              form={manualLeadForm}
              setForm={setManualLeadForm}
              saving={saving}
              createManualLead={createManualLead}
              createFollowUp={createFollowUp}
              createRegistration={createRegistration}
            />
          ) : null}

          {activeTab === "registrations" ? (
            <RegistrationList
              registrations={registrations}
              saving={saving}
              reviewRegistration={reviewRegistration}
            />
          ) : null}

          {activeTab === "opportunities" ? (
            <OpportunityList
              opportunities={opportunities}
              saving={saving}
              advanceOpportunityStage={advanceOpportunityStage}
              convertToCustomer={convertToCustomer}
            />
          ) : null}

          {activeTab === "customers" ? (
            <CustomerList customers={customers} potentialCustomers={potentialCustomers} />
          ) : null}
        </section>

        {aiOpen ? (
          <AiChatPanel
            messages={aiMessages}
            prompt={aiPrompt}
            suggestions={aiAdvice}
            onPromptChange={setAiPrompt}
            onSubmit={sendAiMessage}
            onClose={() => setAiOpen(false)}
          />
        ) : null}
        </div>
        {!aiOpen ? (
          <button className="ai-floating-entry" type="button" onClick={() => setAiOpen(true)} aria-label="打开 AI 助手">
            <MessageCircle size={20} />
            <span>AI 助手</span>
          </button>
        ) : null}
      </section>
    </main>
  );
}

function AiChatPanel({
  messages,
  prompt,
  suggestions,
  onPromptChange,
  onSubmit,
  onClose,
}: {
  messages: AiMessage[];
  prompt: string;
  suggestions: string[];
  onPromptChange: (value: string) => void;
  onSubmit: (event?: FormEvent<HTMLFormElement>, suggestedPrompt?: string) => void;
  onClose: () => void;
}) {
  const quickPrompts = [
    "总结当前最需要跟进的线索",
    "帮我生成客户跟进话术",
    "解释项目报备查重规则",
  ];

  return (
    <aside className="ai-panel" aria-label="AI 对话框">
      <div className="ai-chat-header">
        <div className="ai-chat-title">
          <span className="ai-avatar">
            <Bot size={18} />
          </span>
          <div>
            <h2>AI 助手</h2>
            <p>CRM 对话工作台</p>
          </div>
        </div>
        <button className="icon-button" type="button" onClick={onClose} title="收起 AI 助手" aria-label="收起 AI 助手">
          <PanelRightClose size={18} />
        </button>
      </div>

      <div className="ai-context">
        {suggestions.map((item) => (
          <button type="button" key={item} onClick={() => onSubmit(undefined, item)}>
            {item}
          </button>
        ))}
      </div>

      <div className="ai-message-list">
        {messages.map((message) => (
          <div className={`ai-message ${message.role}`} key={message.id}>
            <span>{message.role === "assistant" ? "AI" : "我"}</span>
            <p>{message.content}</p>
          </div>
        ))}
      </div>

      <div className="ai-quick-prompts">
        {quickPrompts.map((item) => (
          <button type="button" key={item} onClick={() => onSubmit(undefined, item)}>
            {item}
          </button>
        ))}
      </div>

      <form className="ai-composer" onSubmit={(event) => onSubmit(event)}>
        <textarea
          value={prompt}
          onChange={(event) => onPromptChange(event.target.value)}
          placeholder="输入问题，例如：帮我分析这条线索下一步怎么跟进"
          rows={3}
        />
        <button type="submit" disabled={!prompt.trim()} aria-label="发送">
          <SendHorizontal size={18} />
        </button>
      </form>
    </aside>
  );
}

function Sidebar({
  activeTab,
  setActiveTab,
}: {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
}) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">AI</div>
        <div>
          <strong>CRM SFA</strong>
          <span>智能家居行业</span>
        </div>
      </div>
      <nav className="sidebar-menu" aria-label="主菜单">
        {menuItems.map((item) => (
          <button
            type="button"
            key={item.id}
            className={activeTab === item.id ? "active" : ""}
            onClick={() => setActiveTab(item.id)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-footer">
        <span>AI 入口已预留</span>
      </div>
    </aside>
  );
}

function Metric({
  icon,
  label,
  value,
  wide,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string | number;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "metric wide" : "metric"}>
      <div className="metric-label">
        {icon}
        <span>{label}</span>
      </div>
      <strong>{value}</strong>
    </div>
  );
}

function Workbench({
  urgentLeads,
  pendingRegistrations,
  openOpportunities,
  saving,
  createFollowUp,
  createRegistration,
  setActiveTab,
}: {
  urgentLeads: Lead[];
  pendingRegistrations: Registration[];
  openOpportunities: Opportunity[];
  saving: string | null;
  createFollowUp: (lead: Lead) => Promise<void>;
  createRegistration: (lead: Lead) => Promise<void>;
  setActiveTab: (tab: WorkspaceTab) => void;
}) {
  return (
    <>
      <div className="quick-actions">
        <button type="button" onClick={() => setActiveTab("events")}>
          <CalendarDays size={16} />
          新增展会
        </button>
        <button type="button" onClick={() => setActiveTab("leads")}>
          <Plus size={16} />
          新增线索
        </button>
        <button type="button" disabled>
          <Sparkles size={16} />
          AI 助手
        </button>
      </div>

      <PrdRuleStrip />

      <div className="section-title">
        <h2>优先跟进</h2>
        <span>{urgentLeads.length} 条</span>
      </div>
      <LeadCards
        leads={urgentLeads.slice(0, 5)}
        saving={saving}
        createFollowUp={createFollowUp}
        createRegistration={createRegistration}
      />

      <div className="workbench-grid">
        <SummaryQueue title="待审核报备" count={pendingRegistrations.length} onOpen={() => setActiveTab("registrations")} />
        <SummaryQueue title="待推进商机" count={openOpportunities.length} onOpen={() => setActiveTab("opportunities")} />
      </div>
    </>
  );
}

function SummaryQueue({ title, count, onOpen }: { title: string; count: number; onOpen: () => void }) {
  return (
    <button type="button" className="summary-queue" onClick={onOpen}>
      <span>{title}</span>
      <strong>{count}</strong>
    </button>
  );
}

function PrdRuleStrip() {
  return (
    <div className="rule-strip" aria-label="PRD 关键规则">
      {prdRuleCards.map((item) => (
        <div className="rule-card" key={item.title}>
          <span>{item.icon}</span>
          <div>
            <strong>{item.title}</strong>
            <p>{item.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function EventManager({
  events,
  form,
  setForm,
  saving,
  copiedId,
  createEvent,
  copyScanUrl,
}: {
  events: EventRow[];
  form: EventFormState;
  setForm: (value: EventFormState) => void;
  saving: string | null;
  copiedId: string | null;
  createEvent: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  copyScanUrl: (eventId: string) => Promise<void>;
}) {
  return (
    <>
      <div className="section-title">
        <h2>展会活动管理</h2>
        <span>{events.length} 个</span>
      </div>
      <form className="event-form" onSubmit={createEvent}>
        <Field label="展会名称" value={form.name} onChange={(name) => setForm({ ...form, name })} />
        <Field label="城市" value={form.city} onChange={(city) => setForm({ ...form, city })} />
        <Field label="场馆" value={form.venue} onChange={(venue) => setForm({ ...form, venue })} />
        <Field label="开始日期" type="date" value={form.start_date} onChange={(start_date) => setForm({ ...form, start_date })} />
        <Field label="结束日期" type="date" value={form.end_date} onChange={(end_date) => setForm({ ...form, end_date })} />
        <button className="primary-action" type="submit" disabled={saving === "event"}>
          {saving === "event" ? <Loader2 className="spin" size={16} /> : <Plus size={16} />}
          新增展会
        </button>
      </form>

      <div className="event-grid">
        {events.length === 0 ? (
          <EmptyState text="暂无展会活动" />
        ) : (
          events.map((event) => {
            const scanUrl = scanUrlFor(event.id);
            return (
              <article className="event-card" key={event.id}>
                <div className="event-info">
                  <div className="record-title">
                    <h3>{event.name}</h3>
                    <span className="badge blue">H5 收集</span>
                  </div>
                  <p>{[event.city, event.venue].filter(Boolean).join(" · ") || "未填写地点"}</p>
                  <p>{[event.start_date, event.end_date].filter(Boolean).join(" 至 ") || "未填写日期"}</p>
                  <div className="scan-link">
                    <code>{scanUrl}</code>
                  </div>
                  <div className="record-actions">
                    <button type="button" onClick={() => copyScanUrl(event.id)}>
                      <Copy size={15} />
                      {copiedId === event.id ? "已复制" : "复制链接"}
                    </button>
                    <Link className="link-button" href={`/scan/${event.id}`} target="_blank">
                      <ExternalLink size={15} />
                      打开 H5
                    </Link>
                  </div>
                </div>
                <div className="qr-box">
                  <QrSvg value={scanUrl} label={`${event.name} 二维码`} />
                </div>
              </article>
            );
          })
        )}
      </div>
    </>
  );
}

function LeadList({
  leads,
  form,
  setForm,
  saving,
  createManualLead,
  createFollowUp,
  createRegistration,
}: {
  leads: Lead[];
  form: LeadFormState;
  setForm: (value: LeadFormState) => void;
  saving: string | null;
  createManualLead: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  createFollowUp: (lead: Lead) => Promise<void>;
  createRegistration: (lead: Lead) => Promise<void>;
}) {
  return (
    <>
      <div className="section-title">
        <h2>手动新增线索</h2>
        <span>线索池</span>
      </div>
      <LeadForm form={form} setForm={setForm} saving={saving === "manual-lead"} onSubmit={createManualLead} />

      <div className="section-title compact">
        <h2>我的线索</h2>
        <span>{leads.length} 条</span>
      </div>
      <LeadCards
        leads={leads}
        saving={saving}
        createFollowUp={createFollowUp}
        createRegistration={createRegistration}
      />
    </>
  );
}

function LeadForm({
  form,
  setForm,
  saving,
  onSubmit,
}: {
  form: LeadFormState;
  setForm: (value: LeadFormState) => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <form className="lead-form" onSubmit={onSubmit}>
      <Field label="姓名" value={form.name} onChange={(name) => setForm({ ...form, name })} />
      <Field label="联系电话" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
      <Field label="公司名称" value={form.company_name} onChange={(company_name) => setForm({ ...form, company_name })} />
      <Field label="公司地址" value={form.company_address} onChange={(company_address) => setForm({ ...form, company_address })} />
      <label className="toggle-field">
        <input
          type="checkbox"
          checked={form.has_project}
          onChange={(event) => setForm({ ...form, has_project: event.target.checked })}
        />
        <span>有明确项目</span>
      </label>
      <Field label="项目名称" value={form.project_name} onChange={(project_name) => setForm({ ...form, project_name })} />
      <Field label="项目地址" value={form.project_address} onChange={(project_address) => setForm({ ...form, project_address })} />
      <Field label="承办方名称" value={form.contractor_name} onChange={(contractor_name) => setForm({ ...form, contractor_name })} />
      <Field label="预算金额" value={form.budget_amount} onChange={(budget_amount) => setForm({ ...form, budget_amount })} />
      <button className="primary-action" type="submit" disabled={saving}>
        {saving ? <Loader2 className="spin" size={16} /> : <Plus size={16} />}
        加入线索池
      </button>
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function LeadCards({
  leads,
  saving,
  createFollowUp,
  createRegistration,
}: {
  leads: Lead[];
  saving: string | null;
  createFollowUp: (lead: Lead) => Promise<void>;
  createRegistration: (lead: Lead) => Promise<void>;
}) {
  if (leads.length === 0) {
    return <EmptyState text="暂无线索" />;
  }
  return (
    <div className="record-list">
      {leads.map((lead) => {
        const sla = leadSlaInfo(lead);
        return (
          <article className="record-card" key={lead.id}>
            <div className="record-main">
              <div>
                <div className="record-title">
                  <h3>{lead.company_name}</h3>
                  <div className="badge-row">
                    <span className="badge blue">{statusLabel(lead.ai_status)}</span>
                    <span className={`badge ${sla.tone}`}>{sla.label}</span>
                  </div>
                </div>
                <p>{lead.contact_name} · {lead.contact_phone}</p>
                <p>{lead.project_name || "暂未填写项目名称"}</p>
              </div>
              <div className="score">{Number(lead.quality_score ?? 0).toFixed(0)}</div>
            </div>
            <div className="record-meta">
              <span>{lead.company_address}</span>
              <span>{formatMoney(lead.budget_amount)}</span>
              <span>分配时间：{formatDate(lead.assigned_at)}</span>
            </div>
            <div className="record-actions">
              <button onClick={() => createFollowUp(lead)} disabled={saving === `follow-${lead.id}`}>
                {saving === `follow-${lead.id}` ? <Loader2 className="spin" size={15} /> : <Phone size={15} />}
                跟进
              </button>
              <button onClick={() => createRegistration(lead)} disabled={saving === `registration-${lead.id}`}>
                {saving === `registration-${lead.id}` ? (
                  <Loader2 className="spin" size={15} />
                ) : (
                  <ClipboardCheck size={15} />
                )}
                报备
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function RegistrationList({
  registrations,
  saving,
  reviewRegistration,
}: {
  registrations: Registration[];
  saving: string | null;
  reviewRegistration: (registration: Registration, decision: "approved" | "rejected") => Promise<void>;
}) {
  if (registrations.length === 0) {
    return <EmptyState text="暂无项目报备" />;
  }
  return (
    <>
      <div className="section-title">
        <div>
          <h2>项目报备审核</h2>
          <p className="section-note">销售主管仅督办，审核由销售管理部执行；重复判断按项目名称、项目地址、承办方名称。</p>
        </div>
        <span>{registrations.length} 个</span>
      </div>
      <div className="record-list">
        {registrations.map((registration) => {
          const duplicateCount = registration.duplicate_check_result?.possible_duplicates?.length ?? 0;
          const sla = registrationSlaInfo(registration);
          return (
            <article className="record-card" key={registration.id}>
              <div className="record-title">
                <h3>{registration.project_name}</h3>
                <div className="badge-row">
                  <span className={registration.status === "submitted" ? "badge amber" : "badge green"}>
                    {statusLabel(registration.status)}
                  </span>
                  <span className={`badge ${sla.tone}`}>{sla.label}</span>
                </div>
              </div>
              <p>{registration.project_address}</p>
              <div className="record-meta">
                <span>承办方：{registration.contractor_name}</span>
                <span>{formatMoney(registration.budget_amount)}</span>
                <span>提交：{formatDate(registration.submitted_at)}</span>
                <span>审核：{formatDate(registration.reviewed_at)}</span>
              </div>
              <div className="duplicate-box">
                {duplicateCount > 0 ? `疑似重复 ${duplicateCount} 条` : "未发现明确重复报备"}
              </div>
              <div className="record-actions">
                <button
                  onClick={() => reviewRegistration(registration, "approved")}
                  disabled={saving === `review-${registration.id}`}
                >
                  <Check size={15} />
                  通过
                </button>
                <button
                  className="danger"
                  onClick={() => reviewRegistration(registration, "rejected")}
                  disabled={saving === `review-${registration.id}`}
                >
                  <X size={15} />
                  驳回
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}

function OpportunityList({
  opportunities,
  saving,
  advanceOpportunityStage,
  convertToCustomer,
}: {
  opportunities: Opportunity[];
  saving: string | null;
  advanceOpportunityStage: (opportunity: Opportunity) => Promise<void>;
  convertToCustomer: (opportunity: Opportunity) => Promise<void>;
}) {
  if (opportunities.length === 0) {
    return <EmptyState text="暂无商机" />;
  }
  return (
    <>
      <div className="section-title">
        <h2>商机推进</h2>
        <span>{opportunities.length} 个</span>
      </div>
      <div className="record-list">
        {opportunities.map((opportunity) => {
          const currentIndex = opportunityStageIndex(opportunity.stage);
          const nextStage = nextOpportunityStage(opportunity.stage);
          const canConvert = normalizedOpportunityStage(opportunity.stage) === "contract_ready" || opportunity.contract_ready;
          return (
            <article className="record-card" key={opportunity.id}>
              <div className="record-title">
                <h3>{opportunity.name}</h3>
                <div className="badge-row">
                  <span className="badge green">{statusLabel(opportunity.stage)}</span>
                  <span className="badge blue">赢率 {Number(opportunity.probability ?? 0) * 100}%</span>
                </div>
              </div>
              <div className="record-meta">
                <span>{formatMoney(opportunity.estimated_amount)}</span>
                <span>{opportunity.solution_confirmed ? "方案已明确" : "方案待明确"}</span>
                <span>{opportunity.contract_ready ? "合同已准备" : "合同待准备"}</span>
              </div>
              <div className="stage-track" aria-label="商机阶段">
                {opportunityStages.map((stage, index) => (
                  <div
                    className={index <= currentIndex ? "stage-step active" : "stage-step"}
                    key={stage.id}
                  >
                    <span>{stage.label}</span>
                    <small>{stage.probability}%</small>
                  </div>
                ))}
              </div>
              <div className="record-actions">
                <button
                  onClick={() => advanceOpportunityStage(opportunity)}
                  disabled={!nextStage || Boolean(opportunity.customer_id) || saving === `stage-${opportunity.id}`}
                >
                  {saving === `stage-${opportunity.id}` ? <Loader2 className="spin" size={15} /> : <ChevronRight size={15} />}
                  推进阶段
                </button>
                <button
                  onClick={() => convertToCustomer(opportunity)}
                  disabled={!canConvert || Boolean(opportunity.customer_id) || saving === `customer-${opportunity.id}`}
                >
                  {saving === `customer-${opportunity.id}` ? <Loader2 className="spin" size={15} /> : <Check size={15} />}
                  转客户
                </button>
              </div>
              {!canConvert ? (
                <p className="helper-text">PRD 条件：报备通过后推进到“合同准备”，才允许转为合作客户。</p>
              ) : null}
            </article>
          );
        })}
      </div>
    </>
  );
}

function CustomerList({
  customers,
  potentialCustomers,
}: {
  customers: Customer[];
  potentialCustomers: PotentialCustomer[];
}) {
  return (
    <>
      <div className="section-title">
        <h2>合作客户</h2>
        <span>{customers.length} 个</span>
      </div>
      <div className="record-list">
        {customers.length === 0 ? (
          <EmptyState text="暂无合作客户" />
        ) : (
          customers.map((customer) => (
            <article className="record-card" key={customer.id}>
              <div className="record-title">
                <h3>{customer.name}</h3>
                <span className="badge green">{statusLabel(customer.cooperation_status)}</span>
              </div>
              <p>{customer.company_address || "未填写地址"}</p>
            </article>
          ))
        )}
      </div>
      <div className="section-title compact">
        <h2>潜在客户</h2>
        <span>{potentialCustomers.length} 个</span>
      </div>
      <div className="record-list">
        {potentialCustomers.length === 0 ? (
          <EmptyState text="暂无潜在客户" />
        ) : (
          potentialCustomers.map((customer) => (
            <article className="record-card" key={customer.id}>
              <div className="record-title">
                <h3>{customer.name}</h3>
                <span className="badge amber">{statusLabel(customer.status)}</span>
              </div>
              <p>{customer.project_name || "未填写项目"}</p>
              <p>{customer.reason}</p>
            </article>
          ))
        )}
      </div>
    </>
  );
}

function EmptyState({ text }: { text: string }) {
  return <div className="empty-state">{text}</div>;
}
