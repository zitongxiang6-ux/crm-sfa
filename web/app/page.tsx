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
  Eye,
  Edit3,
  Home as HomeIcon,
  Loader2,
  LogOut,
  MessageCircle,
  PanelRightClose,
  Phone,
  Plus,
  RefreshCw,
  SendHorizontal,
  ShieldCheck,
  Settings,
  Sparkles,
  Target,
  TimerReset,
  Trash2,
  UserCog,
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
  status?: EventStatus | null;
  qr_code_id?: string | null;
};

type Lead = {
  id: string;
  source: string;
  exhibition_event_id?: string | null;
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
  project_contact_name?: string | null;
  project_contact_phone?: string | null;
  project_detail_address?: string | null;
  project_source?: string | null;
  business_type?: string | null;
  designer_name?: string | null;
  proprietor_name?: string | null;
  project_description?: string | null;
  solution_scope?: string | null;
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
  legal_representative?: string | null;
  short_name?: string | null;
  common_currency?: string | null;
  registered_capital?: string | number | null;
  registered_capital_currency?: string | null;
  contact_name?: string | null;
  contact_title?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  contact_region?: string | null;
  contact_detail_address?: string | null;
  registered_region?: string | null;
  registered_detail_address?: string | null;
  business_license_url?: string | null;
  owner_name?: string | null;
  cooperation_status: string;
  company_address?: string | null;
  created_from_lead_id?: string | null;
  created_from_registration_id?: string | null;
  created_from_opportunity_id?: string | null;
};

type Department = {
  id: string;
  name: string;
  parent_id?: string | null;
  manager_name?: string | null;
  status: string;
};

type Role = {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  menu_permissions: string[];
  status: string;
};

type Employee = {
  id: string;
  username?: string | null;
  name: string;
  phone?: string | null;
  email?: string | null;
  department_id?: string | null;
  department?: Department | null;
  role_ids: string[];
  roles: Role[];
  role: string;
  status: string;
};

type SessionUser = Employee & {
  menu_permissions: string[];
};

type LoginResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: SessionUser;
};
type FollowUp = {
  id: string;
  channel: string;
  summary: string;
  next_action?: string | null;
  next_follow_up_at?: string | null;
  created_at?: string | null;
};

type LifecycleItem = {
  stage: string;
  title: string;
  status: string;
  occurred_at?: string | null;
  description: string;
};

type WorkspaceTab = "workbench" | "events" | "leads" | "registrations" | "opportunities" | "customers" | "employees" | "roles" | "departments";

type LeadFormState = {
  source: string;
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

type EventStatus = "scheduled" | "active" | "paused" | "ended";

type FollowUpFormState = {
  channel: string;
  summary: string;
  next_action: string;
  next_follow_up_at: string;
};

type RegistrationFormState = {
  project_name: string;
  project_contact_name: string;
  project_address: string;
  project_detail_address: string;
  project_contact_phone: string;
  project_source: string;
  business_type: string;
  designer_name: string;
  proprietor_name: string;
  contractor_name: string;
  budget_amount: string;
  solution_scope: string;
  project_description: string;
};

type ReviewFormState = {
  decision: "approved" | "rejected";
  comment: string;
};

type CustomerFormState = {
  name: string;
  legal_representative: string;
  short_name: string;
  common_currency: string;
  registered_capital: string;
  registered_capital_currency: string;
  contact_name: string;
  contact_title: string;
  contact_phone: string;
  contact_email: string;
  contact_region: string;
  contact_detail_address: string;
  registered_region: string;
  registered_detail_address: string;
  business_license_url: string;
  owner_name: string;
};

type LoginFormState = {
  username: string;
  password: string;
};

type EmployeeFormState = {
  username: string;
  password: string;
  name: string;
  phone: string;
  email: string;
  department_id: string;
  role_ids: string[];
  status: string;
};

type RoleFormState = {
  name: string;
  code: string;
  description: string;
  menu_permissions: string[];
  status: string;
};

type DepartmentFormState = {
  name: string;
  manager_name: string;
  parent_id: string;
  status: string;
};
type AiMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
};

type AiQueryResult = {
  id: string;
  type: "lead" | "customer";
  title: string;
  subtitle?: string | null;
  status?: string | null;
  status_label?: string | null;
  summary?: string | null;
  amount?: number | null;
};

type AiQueryResponse = {
  answer: string;
  intent: Record<string, unknown>;
  results: AiQueryResult[];
  next_steps: string[];
};

const menuItems: Array<{
  id: WorkspaceTab;
  label: string;
  icon: React.ReactNode;
  permission: string;
  group?: "系统设置";
}> = [
  { id: "workbench", label: "首页", icon: <HomeIcon size={18} />, permission: "workbench" },
  { id: "events", label: "展会活动管理", icon: <CalendarDays size={18} />, permission: "events" },
  { id: "leads", label: "线索池", icon: <Users size={18} />, permission: "leads" },
  { id: "opportunities", label: "商机池", icon: <BadgeCheck size={18} />, permission: "opportunities" },
  { id: "customers", label: "客户池", icon: <Building2 size={18} />, permission: "customers" },
  { id: "registrations", label: "项目管理", icon: <BriefcaseBusiness size={18} />, permission: "registrations" },
  { id: "employees", label: "员工管理", icon: <UserCog size={18} />, permission: "settings.employees", group: "系统设置" },
  { id: "roles", label: "角色管理", icon: <ShieldCheck size={18} />, permission: "settings.roles", group: "系统设置" },
  { id: "departments", label: "部门管理", icon: <Building2 size={18} />, permission: "settings.departments", group: "系统设置" },
];

const systemPermissionOptions = menuItems.map((item) => ({
  value: item.permission,
  label: item.group ? `${item.group} / ${item.label}` : item.label,
}));

const AUTH_TOKEN_KEY = "crm-sfa-access-token";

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
  source: "",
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

const initialEventForm: EventFormState = {
  name: "",
  city: "",
  venue: "",
  start_date: "",
  end_date: "",
};

const initialFollowUpForm: FollowUpFormState = {
  channel: "phone",
  summary: "",
  next_action: "",
  next_follow_up_at: "",
};

const initialRegistrationForm: RegistrationFormState = {
  project_name: "",
  project_contact_name: "",
  project_address: "",
  project_detail_address: "",
  project_contact_phone: "",
  project_source: "",
  business_type: "",
  designer_name: "",
  proprietor_name: "",
  contractor_name: "",
  budget_amount: "",
  solution_scope: "",
  project_description: "",
};

const initialReviewForm: ReviewFormState = {
  decision: "approved",
  comment: "",
};

const initialCustomerForm: CustomerFormState = {
  name: "",
  legal_representative: "",
  short_name: "",
  common_currency: "CNY",
  registered_capital: "",
  registered_capital_currency: "CNY",
  contact_name: "",
  contact_title: "",
  contact_phone: "",
  contact_email: "",
  contact_region: "",
  contact_detail_address: "",
  registered_region: "",
  registered_detail_address: "",
  business_license_url: "",
  owner_name: "",
};

const initialEmployeeForm: EmployeeFormState = {
  username: "",
  password: "",
  name: "",
  phone: "",
  email: "",
  department_id: "",
  role_ids: [],
  status: "active",
};

const initialRoleForm: RoleFormState = {
  name: "",
  code: "",
  description: "",
  menu_permissions: [],
  status: "active",
};

const initialDepartmentForm: DepartmentFormState = {
  name: "",
  manager_name: "",
  parent_id: "",
  status: "active",
};

const leadSourceOptions = [
  { value: "social_media", label: "公众号、抖音、小红书、YouTube等媒体平台" },
  { value: "official_consultation", label: "官网咨询，400咨询" },
  { value: "exhibition_retained_file", label: "展会留存文件信息" },
  { value: "referral", label: "老客户/朋友/内部领导推荐" },
  { value: "other", label: "其他" },
];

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
    rejected: "未通过",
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
  return { label: "报备规则已记录", tone: "blue" };
}

function registrationStatusTone(status: string) {
  if (status === "submitted") {
    return "amber";
  }
  if (status === "rejected") {
    return "red";
  }
  if (status === "approved") {
    return "green";
  }
  return "blue";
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
        ...(typeof window !== "undefined" && window.sessionStorage.getItem(AUTH_TOKEN_KEY)
          ? { Authorization: `Bearer ${window.sessionStorage.getItem(AUTH_TOKEN_KEY)}` }
          : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch (error) {
    throw new Error(apiConnectionError(error));
  }
  if (!response.ok) {
    const rawMessage = await response.text();
    let message = rawMessage;
    try {
      const parsed = JSON.parse(rawMessage) as { detail?: string };
      message = parsed.detail || rawMessage;
    } catch {
      // Keep the original response when it is not JSON.
    }
    if (response.status === 401 && typeof window !== "undefined") {
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
      window.dispatchEvent(new Event("crm-auth-expired"));
    }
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

function registrationPayload(form: RegistrationFormState) {
  return {
    project_name: form.project_name,
    project_address: form.project_address,
    contractor_name: form.contractor_name,
    budget_amount: form.budget_amount ? Number(form.budget_amount) : null,
    solution_scope: form.solution_scope || null,
    project_contact_name: form.project_contact_name || null,
    project_contact_phone: form.project_contact_phone || null,
    project_detail_address: form.project_detail_address || null,
    project_source: form.project_source || null,
    business_type: form.business_type || null,
    designer_name: form.designer_name || null,
    proprietor_name: form.proprietor_name || null,
    project_description: form.project_description || null,
  };
}

function followUpPayload(form: FollowUpFormState) {
  return {
    channel: form.channel,
    summary: form.summary,
    next_action: form.next_action || null,
    next_follow_up_at: form.next_follow_up_at ? new Date(form.next_follow_up_at).toISOString() : null,
  };
}

function customerPayload(form: CustomerFormState) {
  return {
    ...form,
    registered_capital: form.registered_capital ? Number(form.registered_capital) : 0,
    short_name: form.short_name || null,
    contact_email: form.contact_email || null,
    business_license_url: form.business_license_url || null,
  };
}

function registrationFormFromLead(lead: Lead): RegistrationFormState {
  return {
    ...initialRegistrationForm,
    project_name: lead.project_name || `${lead.company_name}智能家居项目`,
    project_contact_name: lead.contact_name,
    project_address: lead.project_address || lead.company_address,
    project_detail_address: lead.project_address || lead.company_address,
    project_contact_phone: lead.contact_phone,
    project_source: leadSourceLabel(lead),
    contractor_name: lead.contractor_name || lead.company_name,
    budget_amount: lead.budget_amount ? String(lead.budget_amount) : "",
  };
}

function customerFormFromOpportunity(opportunity: Opportunity): CustomerFormState {
  return {
    ...initialCustomerForm,
    name: opportunity.name,
    short_name: opportunity.name,
    registered_capital: opportunity.estimated_amount ? String(opportunity.estimated_amount) : "",
  };
}

function customerFormFromCustomer(customer: Customer): CustomerFormState {
  return {
    name: customer.name,
    legal_representative: customer.legal_representative ?? "",
    short_name: customer.short_name ?? "",
    common_currency: customer.common_currency ?? "CNY",
    registered_capital: customer.registered_capital ? String(customer.registered_capital) : "",
    registered_capital_currency: customer.registered_capital_currency ?? "CNY",
    contact_name: customer.contact_name ?? "",
    contact_title: customer.contact_title ?? "",
    contact_phone: customer.contact_phone ?? "",
    contact_email: customer.contact_email ?? "",
    contact_region: customer.contact_region ?? "",
    contact_detail_address: customer.contact_detail_address ?? customer.company_address ?? "",
    registered_region: customer.registered_region ?? "",
    registered_detail_address: customer.registered_detail_address ?? "",
    business_license_url: customer.business_license_url ?? "",
    owner_name: customer.owner_name ?? "",
  };
}

function formatAiQueryReply(data: AiQueryResponse) {
  const rows = data.results.slice(0, 6).map((item, index) => {
    const typeLabel = item.type === "lead" ? "线索" : "客户";
    const status = item.status ? ` / ${statusLabel(item.status)}` : "";
    const summary = item.summary ? ` / ${item.summary}` : "";
    return `${index + 1}. [${typeLabel}] ${item.title}${status}\n   ${item.subtitle || "未填写联系人"}${summary}`;
  });
  if (rows.length === 0) {
    return data.answer;
  }
  return `${data.answer}\n\n${rows.join("\n")}`;
}

export default function Home() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("workbench");
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginForm, setLoginForm] = useState<LoginFormState>({ username: "", password: "" });
  const [loginError, setLoginError] = useState<string | null>(null);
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
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [manualLeadForm, setManualLeadForm] = useState<LeadFormState>(initialLeadForm);
  const [eventForm, setEventForm] = useState<EventFormState>(initialEventForm);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [workbenchEventModalOpen, setWorkbenchEventModalOpen] = useState(false);
  const [workbenchLeadModalOpen, setWorkbenchLeadModalOpen] = useState(false);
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
  const workbenchRegistrations = registrations;
  const workbenchOpportunities = opportunities;

  function canAccess(permission: string) {
    return sessionUser?.role === "admin" || sessionUser?.menu_permissions.includes(permission) || false;
  }

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const [
        summaryData,
        eventData,
        leadData,
        registrationData,
        opportunityData,
        potentialData,
        customerData,
        employeeData,
        roleData,
        departmentData,
      ] =
        await Promise.all([
          canAccess("workbench") ? request<Summary>("/api/v1/dashboards/mvp-summary") : Promise.resolve(initialSummary),
          canAccess("events") ? request<EventRow[]>("/api/v1/exhibition-events") : Promise.resolve([]),
          canAccess("leads") ? request<Lead[]>("/api/v1/leads") : Promise.resolve([]),
          canAccess("registrations") ? request<Registration[]>("/api/v1/project-registrations") : Promise.resolve([]),
          canAccess("opportunities") ? request<Opportunity[]>("/api/v1/opportunities") : Promise.resolve([]),
          canAccess("customers") ? request<PotentialCustomer[]>("/api/v1/potential-customers") : Promise.resolve([]),
          canAccess("customers") ? request<Customer[]>("/api/v1/customers") : Promise.resolve([]),
          canAccess("settings.employees") ? request<Employee[]>("/api/v1/system/employees") : Promise.resolve([]),
          canAccess("settings.roles") || canAccess("settings.employees") ? request<Role[]>("/api/v1/system/roles") : Promise.resolve([]),
          canAccess("settings.departments") || canAccess("settings.employees") ? request<Department[]>("/api/v1/system/departments") : Promise.resolve([]),
        ]);
      setSummary(summaryData);
      setEvents(eventData);
      setLeads(leadData);
      setRegistrations(registrationData);
      setOpportunities(opportunityData);
      setPotentialCustomers(potentialData);
      setCustomers(customerData);
      setEmployees(employeeData);
      setRoles(roleData);
      setDepartments(departmentData);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const token = window.sessionStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      setAuthChecking(false);
      return;
    }
    request<{ user: SessionUser }>("/api/v1/auth/me")
      .then((data) => setSessionUser(data.user))
      .catch(() => setSessionUser(null))
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    const handleExpired = () => {
      setSessionUser(null);
      setAuthChecking(false);
      setLoginError("登录状态已失效，请重新登录");
    };
    window.addEventListener("crm-auth-expired", handleExpired);
    return () => window.removeEventListener("crm-auth-expired", handleExpired);
  }, []);

  useEffect(() => {
    if (!sessionUser) {
      return;
    }
    const availableMenus = menuItems.filter(
      (item) => sessionUser.role === "admin" || sessionUser.menu_permissions.includes(item.permission),
    );
    if (!availableMenus.some((item) => item.id === activeTab)) {
      setActiveTab(availableMenus[0]?.id ?? "workbench");
    }
    refresh();
  }, [sessionUser]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving("login");
    setLoginError(null);
    try {
      const data = await request<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(loginForm),
      });
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, data.access_token);
      setSessionUser(data.user);
      setLoginForm({ username: "", password: "" });
    } catch (nextError) {
      setLoginError(nextError instanceof Error ? nextError.message : "登录失败");
    } finally {
      setSaving(null);
      setAuthChecking(false);
    }
  }

  function logout() {
    window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    setSessionUser(null);
    setActiveTab("workbench");
    setError(null);
  }

  async function saveEmployee(form: EmployeeFormState, employeeId?: string) {
    setSaving(employeeId ? `employee-${employeeId}` : "employee-new");
    setError(null);
    try {
      await request(employeeId ? `/api/v1/system/employees/${employeeId}` : "/api/v1/system/employees", {
        method: employeeId ? "PATCH" : "POST",
        body: JSON.stringify({
          ...form,
          password: form.password || (employeeId ? null : ""),
          department_id: form.department_id || null,
        }),
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "保存员工失败");
      throw nextError;
    } finally {
      setSaving(null);
    }
  }

  async function saveRole(form: RoleFormState, roleId?: string) {
    setSaving(roleId ? `role-${roleId}` : "role-new");
    setError(null);
    try {
      await request(roleId ? `/api/v1/system/roles/${roleId}` : "/api/v1/system/roles", {
        method: roleId ? "PATCH" : "POST",
        body: JSON.stringify(form),
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "保存角色失败");
      throw nextError;
    } finally {
      setSaving(null);
    }
  }

  async function saveDepartment(form: DepartmentFormState, departmentId?: string) {
    setSaving(departmentId ? `department-${departmentId}` : "department-new");
    setError(null);
    try {
      await request(
        departmentId ? `/api/v1/system/departments/${departmentId}` : "/api/v1/system/departments",
        {
          method: departmentId ? "PATCH" : "POST",
          body: JSON.stringify({
            ...form,
            parent_id: form.parent_id || null,
            manager_name: form.manager_name || null,
          }),
        },
      );
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "保存部门失败");
      throw nextError;
    } finally {
      setSaving(null);
    }
  }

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
          status: "scheduled",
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

  async function updateEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEventId) {
      await createEvent(event);
      return;
    }
    setSaving("event");
    setError(null);
    try {
      await request<EventRow>(`/api/v1/exhibition-events/${editingEventId}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...eventForm,
          start_date: eventForm.start_date || null,
          end_date: eventForm.end_date || null,
        }),
      });
      setEditingEventId(null);
      setEventForm(initialEventForm);
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "更新展会失败");
    } finally {
      setSaving(null);
    }
  }

  function editEvent(event: EventRow) {
    setEditingEventId(event.id);
    setEventForm({
      name: event.name,
      city: event.city ?? "",
      venue: event.venue ?? "",
      start_date: event.start_date ?? "",
      end_date: event.end_date ?? "",
    });
  }

  function cancelEditEvent() {
    setEditingEventId(null);
    setEventForm(initialEventForm);
  }

  async function changeEventStatus(event: EventRow, status: EventStatus) {
    setSaving(`event-status-${event.id}`);
    setError(null);
    try {
      await request<EventRow>(`/api/v1/exhibition-events/${event.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "更新展会状态失败");
    } finally {
      setSaving(null);
    }
  }

  async function deleteEvent(event: EventRow) {
    if (!window.confirm(`确定删除展会「${event.name}」吗？`)) {
      return;
    }
    setSaving(`event-delete-${event.id}`);
    setError(null);
    try {
      await request(`/api/v1/exhibition-events/${event.id}`, { method: "DELETE" });
      if (editingEventId === event.id) {
        cancelEditEvent();
      }
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "删除展会失败");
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

  async function updateLead(leadId: string, form: LeadFormState) {
    setSaving(`lead-edit-${leadId}`);
    setError(null);
    try {
      await request<Lead>(`/api/v1/leads/${leadId}`, {
        method: "PATCH",
        body: JSON.stringify(leadPayload(form)),
      });
      setManualLeadForm(initialLeadForm);
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "编辑线索失败");
    } finally {
      setSaving(null);
    }
  }

  async function deleteLead(lead: Lead) {
    if (!window.confirm(`确定删除线索「${lead.company_name}」吗？`)) {
      return;
    }
    setSaving(`lead-delete-${lead.id}`);
    setError(null);
    try {
      await request(`/api/v1/leads/${lead.id}`, { method: "DELETE" });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "删除线索失败");
    } finally {
      setSaving(null);
    }
  }

  async function copyScanUrl(eventId: string) {
    await navigator.clipboard.writeText(scanUrlFor(eventId));
    setCopiedId(eventId);
    window.setTimeout(() => setCopiedId(null), 1600);
  }

  async function createFollowUp(lead: Lead, form: FollowUpFormState) {
    setSaving(`follow-${lead.id}`);
    setError(null);
    try {
      await request(`/api/v1/leads/${lead.id}/follow-ups`, {
        method: "POST",
        body: JSON.stringify(followUpPayload(form)),
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "跟进失败");
    } finally {
      setSaving(null);
    }
  }

  async function createRegistration(lead: Lead, form: RegistrationFormState) {
    setSaving(`registration-${lead.id}`);
    setError(null);
    try {
      const registration = await request<Registration>(`/api/v1/leads/${lead.id}/project-registrations`, {
        method: "POST",
        body: JSON.stringify(registrationPayload(form)),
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

  async function reviewRegistration(registration: Registration, form: ReviewFormState) {
    setSaving(`review-${registration.id}`);
    setError(null);
    try {
      await request(`/api/v1/project-registrations/${registration.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          decision: form.decision,
          comment: form.comment || (form.decision === "approved" ? "项目唯一，允许进入方案确认。" : "区域内已有相似报备，转潜客维护。"),
        }),
      });
      await refresh();
      setActiveTab(form.decision === "approved" ? "opportunities" : "customers");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "审核失败");
    } finally {
      setSaving(null);
    }
  }

  async function convertToCustomer(opportunity: Opportunity, form: CustomerFormState) {
    setSaving(`customer-${opportunity.id}`);
    setError(null);
    try {
      await request(`/api/v1/opportunities/${opportunity.id}/convert-to-customer`, {
        method: "POST",
        body: JSON.stringify(customerPayload(form)),
      });
      await refresh();
      setActiveTab("customers");
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "转客户失败");
    } finally {
      setSaving(null);
    }
  }

  async function updateCustomer(customer: Customer, form: CustomerFormState) {
    setSaving(`customer-edit-${customer.id}`);
    setError(null);
    try {
      await request(`/api/v1/customers/${customer.id}`, {
        method: "PATCH",
        body: JSON.stringify(customerPayload(form)),
      });
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "更新客户失败");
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
    workbenchRegistrations.length > 0 ? `项目管理列表当前有 ${workbenchRegistrations.length} 个报备。` : "项目管理列表为空。",
    workbenchOpportunities.length > 0 ? `商机池列表当前有 ${workbenchOpportunities.length} 个商机。` : "商机池列表为空。",
  ];
  const activeMenu = menuItems.find((item) => item.id === activeTab);
  const isWorkbench = activeTab === "workbench";

  async function sendAiMessage(event?: FormEvent<HTMLFormElement>, suggestedPrompt?: string) {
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
    setAiMessages((messages) => [...messages, userMessage]);
    setAiPrompt("");
    setAiOpen(true);
    try {
      const data = await request<AiQueryResponse>("/api/v1/ai/query", {
        method: "POST",
        body: JSON.stringify({ query: nextPrompt }),
      });
      const assistantMessage: AiMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: formatAiQueryReply(data),
      };
      setAiMessages((messages) => [...messages, assistantMessage]);
    } catch (nextError) {
      const assistantMessage: AiMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: nextError instanceof Error ? nextError.message : "AI 查询失败，请稍后再试。",
      };
      setAiMessages((messages) => [...messages, assistantMessage]);
    }
  }

  if (authChecking) {
    return (
      <main className="login-shell">
        <div className="login-loading">
          <Loader2 className="spin" size={24} />
          <span>正在校验登录状态</span>
        </div>
      </main>
    );
  }

  if (!sessionUser) {
    return (
      <LoginPage
        form={loginForm}
        setForm={setLoginForm}
        error={loginError}
        saving={saving === "login"}
        onSubmit={login}
      />
    );
  }

  return (
    <main className="app-layout">
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} user={sessionUser} onLogout={logout} />
      <section className="shell">
        {isWorkbench ? (
          <header className="topbar">
        <div>
          <p className="eyebrow">智能家居行业</p>
          <h1>AI CRM 工作台</h1>
        </div>
          </header>
        ) : null}

        {error ? <div className="notice error">{error}</div> : null}

      <div className={aiOpen ? "workspace" : "workspace ai-collapsed"}>
        <section className="primary-panel">
          {!isWorkbench ? <PageBreadcrumb title={activeMenu?.label ?? ""} /> : null}
          {activeTab === "workbench" ? (
            <Workbench
              urgentLeads={urgentLeads}
              registrations={workbenchRegistrations}
              opportunities={workbenchOpportunities}
              saving={saving}
              createFollowUp={createFollowUp}
              createRegistration={createRegistration}
              setActiveTab={setActiveTab}
              openEventModal={() => setWorkbenchEventModalOpen(true)}
              openLeadModal={() => setWorkbenchLeadModalOpen(true)}
            />
          ) : null}

          {activeTab === "events" ? (
            <EventManager
              events={events}
              form={eventForm}
              setForm={setEventForm}
              saving={saving}
              copiedId={copiedId}
              editingEventId={editingEventId}
              onSubmitEvent={editingEventId ? updateEvent : createEvent}
              editEvent={editEvent}
              cancelEditEvent={cancelEditEvent}
              changeEventStatus={changeEventStatus}
              deleteEvent={deleteEvent}
              copyScanUrl={copyScanUrl}
            />
          ) : null}

          {activeTab === "leads" ? (
            <LeadList
              leads={leads}
              events={events}
              form={manualLeadForm}
              setForm={setManualLeadForm}
              saving={saving}
              createManualLead={createManualLead}
              updateLead={updateLead}
              deleteLead={deleteLead}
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
            <CustomerList customers={customers} potentialCustomers={potentialCustomers} saving={saving} updateCustomer={updateCustomer} />
          ) : null}

          {activeTab === "employees" ? (
            <EmployeeManager
              employees={employees}
              roles={roles}
              departments={departments}
              saving={saving}
              onSave={saveEmployee}
            />
          ) : null}

          {activeTab === "roles" ? (
            <RoleManager roles={roles} saving={saving} onSave={saveRole} />
          ) : null}

          {activeTab === "departments" ? (
            <DepartmentManager departments={departments} saving={saving} onSave={saveDepartment} />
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
      {workbenchEventModalOpen ? (
        <Modal title="新增展会" onClose={() => setWorkbenchEventModalOpen(false)}>
          <form
            className="modal-form"
            onSubmit={async (event) => {
              await createEvent(event);
              setWorkbenchEventModalOpen(false);
            }}
          >
            <Field label="展会名称" required value={eventForm.name} onChange={(name) => setEventForm({ ...eventForm, name })} />
            <Field label="城市" value={eventForm.city} onChange={(city) => setEventForm({ ...eventForm, city })} />
            <Field label="场馆" value={eventForm.venue} onChange={(venue) => setEventForm({ ...eventForm, venue })} />
            <Field label="开始日期" required type="date" value={eventForm.start_date} onChange={(start_date) => setEventForm({ ...eventForm, start_date })} />
            <Field label="结束日期" required type="date" value={eventForm.end_date} onChange={(end_date) => setEventForm({ ...eventForm, end_date })} />
            <div className="modal-actions">
              <button className="secondary-action" type="button" onClick={() => setWorkbenchEventModalOpen(false)}>
                取消
              </button>
              <button className="primary-action" type="submit" disabled={saving === "event"}>
                {saving === "event" ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
                提交
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
      {workbenchLeadModalOpen ? (
        <Modal title="新增线索" onClose={() => setWorkbenchLeadModalOpen(false)}>
          <LeadForm
            form={manualLeadForm}
            setForm={setManualLeadForm}
            saving={saving === "manual-lead"}
            onSubmit={async (event) => {
              await createManualLead(event);
              setWorkbenchLeadModalOpen(false);
            }}
          />
        </Modal>
      ) : null}
    </main>
  );
}

function LoginPage({
  form,
  setForm,
  error,
  saving,
  onSubmit,
}: {
  form: LoginFormState;
  setForm: (form: LoginFormState) => void;
  error: string | null;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  return (
    <main className="login-shell">
      <section className="login-brand-panel">
        <div className="login-brand-mark">AI</div>
        <p>智能家居行业</p>
        <h1>CRM SFA</h1>
        <span>统一管理线索、商机、客户与项目全生命周期</span>
      </section>
      <section className="login-form-panel">
        <div className="login-form-heading">
          <span className="login-icon"><ShieldCheck size={22} /></span>
          <div>
            <h2>登录工作台</h2>
            <p>请输入系统管理员分配的账号</p>
          </div>
        </div>
        {error ? <div className="notice error">{error}</div> : null}
        <form className="login-form" onSubmit={onSubmit}>
          <label className="field">
            <span>登录账号</span>
            <input
              required
              autoComplete="username"
              value={form.username}
              onChange={(event) => setForm({ ...form, username: event.target.value })}
              placeholder="请输入账号"
            />
          </label>
          <label className="field">
            <span>登录密码</span>
            <input
              required
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              placeholder="请输入密码"
            />
          </label>
          <button className="primary-action login-submit" type="submit" disabled={saving}>
            {saving ? <Loader2 className="spin" size={17} /> : <ShieldCheck size={17} />}
            登录系统
          </button>
        </form>
        <p className="login-default-account">初始管理员账号：admin&nbsp;&nbsp;密码：admin</p>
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
  onSubmit: (event?: FormEvent<HTMLFormElement>, suggestedPrompt?: string) => void | Promise<void>;
  onClose: () => void;
}) {
  const quickPrompts = [
    "查询有项目的线索",
    "查询杭州客户",
    "线索和客户各有多少",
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

function PageBreadcrumb({ title }: { title: string }) {
  return (
    <div className="page-breadcrumb">
      <span>CRM SFA</span>
      <ChevronRight size={14} />
      <strong>{title}</strong>
    </div>
  );
}

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-panel">
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-button" type="button" onClick={onClose} aria-label="关闭">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Pagination({
  page,
  total,
  pageSize,
  onPageChange,
}: {
  page: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pageCount);
  return (
    <div className="pagination">
      <span>第 {safePage} / {pageCount} 页，共 {total} 条</span>
      <button type="button" disabled={safePage <= 1} onClick={() => onPageChange(safePage - 1)}>
        上一页
      </button>
      <button type="button" disabled={safePage >= pageCount} onClick={() => onPageChange(safePage + 1)}>
        下一页
      </button>
    </div>
  );
}

function MoreActions({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="more-actions">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label="更多操作">
        ...
      </button>
      {open ? <div className="more-actions-menu">{children}</div> : null}
    </div>
  );
}

function leadSourceLabel(lead: Lead, events: EventRow[] = []) {
  const source = leadSourceOptions.find((item) => item.value === lead.source)?.label ?? lead.source;
  if (lead.source === "exhibition_retained_file" && lead.exhibition_event_id) {
    const event = events.find((item) => item.id === lead.exhibition_event_id);
    return event ? `${source} / ${event.name}` : `${source} / ${lead.exhibition_event_id}`;
  }
  return source || "未填写";
}

function Sidebar({
  activeTab,
  setActiveTab,
  user,
  onLogout,
}: {
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  user: SessionUser;
  onLogout: () => void;
}) {
  const visibleItems = menuItems.filter(
    (item) => user.role === "admin" || user.menu_permissions.includes(item.permission),
  );
  const businessItems = visibleItems.filter((item) => !item.group);
  const settingItems = visibleItems.filter((item) => item.group === "系统设置");

  function renderMenuItem(item: (typeof menuItems)[number]) {
    return (
      <button
        type="button"
        key={item.id}
        className={activeTab === item.id ? "active" : ""}
        onClick={() => setActiveTab(item.id)}
      >
        {item.icon}
        <span>{item.label}</span>
      </button>
    );
  }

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
        {businessItems.map(renderMenuItem)}
        {settingItems.length > 0 ? (
          <div className="sidebar-group-label">
            <Settings size={14} />
            <span>系统设置</span>
          </div>
        ) : null}
        {settingItems.map(renderMenuItem)}
      </nav>
      <div className="sidebar-footer">
        <div className="sidebar-user">
          <span className="sidebar-user-avatar">{user.name.slice(0, 1)}</span>
          <div>
            <strong>{user.name}</strong>
            <span>{user.roles.map((role) => role.name).join("、") || "未分配角色"}</span>
          </div>
          <button type="button" onClick={onLogout} title="退出登录" aria-label="退出登录">
            <LogOut size={17} />
          </button>
        </div>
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
  registrations,
  opportunities,
  saving,
  createFollowUp,
  createRegistration,
  setActiveTab,
  openEventModal,
  openLeadModal,
}: {
  urgentLeads: Lead[];
  registrations: Registration[];
  opportunities: Opportunity[];
  saving: string | null;
  createFollowUp: (lead: Lead, form: FollowUpFormState) => Promise<void>;
  createRegistration: (lead: Lead, form: RegistrationFormState) => Promise<void>;
  setActiveTab: (tab: WorkspaceTab) => void;
  openEventModal: () => void;
  openLeadModal: () => void;
}) {
  return (
    <>
      <div className="quick-actions">
        <button type="button" onClick={openEventModal}>
          <CalendarDays size={16} />
          新增展会
        </button>
        <button type="button" onClick={openLeadModal}>
          <Plus size={16} />
          新增线索
        </button>
      </div>

      <PrdRuleStrip />

      <div className="workbench-grid">
        <SummaryQueue
          icon={<Users size={18} />}
          title="线索池"
          description="待跟进与可报备线索"
          count={urgentLeads.length}
          tone="blue"
          onOpen={() => setActiveTab("leads")}
        />
        <SummaryQueue
          icon={<BriefcaseBusiness size={18} />}
          title="项目管理"
          description="项目报备与审核"
          count={registrations.length}
          tone="green"
          onOpen={() => setActiveTab("registrations")}
        />
        <SummaryQueue
          icon={<BadgeCheck size={18} />}
          title="商机池"
          description="推进阶段与转客户"
          count={opportunities.length}
          tone="amber"
          onOpen={() => setActiveTab("opportunities")}
        />
      </div>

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
    </>
  );
}

function SummaryQueue({
  icon,
  title,
  description,
  count,
  tone,
  onOpen,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  count: number;
  tone: "blue" | "green" | "amber";
  onOpen: () => void;
}) {
  return (
    <button type="button" className={`summary-queue ${tone}`} onClick={onOpen}>
      <span className="summary-icon">{icon}</span>
      <span className="summary-copy">
        <strong>{title}</strong>
        <small>{description}</small>
      </span>
      <b>{count}</b>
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
  editingEventId,
  onSubmitEvent,
  editEvent,
  cancelEditEvent,
  changeEventStatus,
  deleteEvent,
  copyScanUrl,
}: {
  events: EventRow[];
  form: EventFormState;
  setForm: (value: EventFormState) => void;
  saving: string | null;
  copiedId: string | null;
  editingEventId: string | null;
  onSubmitEvent: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  editEvent: (event: EventRow) => void;
  cancelEditEvent: () => void;
  changeEventStatus: (event: EventRow, status: EventStatus) => Promise<void>;
  deleteEvent: (event: EventRow) => Promise<void>;
  copyScanUrl: (eventId: string) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | EventStatus | "not_started" | "ongoing">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(1);
  const filteredEvents = events.filter((event) => {
    const status = effectiveEventStatus(event);
    const keyword = query.trim().toLowerCase();
    const matchesKeyword =
      !keyword ||
      [event.name, event.city, event.venue].some((value) => (value ?? "").toLowerCase().includes(keyword));
    const matchesStatus = statusFilter === "all" || status === statusFilter || event.status === statusFilter;
    return matchesKeyword && matchesStatus;
  });
  const pageSize = 8;
  const pagedEvents = filteredEvents.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    if (editingEventId) {
      setModalOpen(true);
    }
  }, [editingEventId]);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, events.length]);

  return (
    <>
      <div className="list-filter-panel">
        <div className="event-toolbar-actions">
          <label className="field compact-field">
            <span>查询</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="展会名称 / 城市 / 场馆" />
          </label>
          <label className="field compact-field">
            <span>状态</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}>
              <option value="all">全部</option>
              <option value="not_started">未开始</option>
              <option value="ongoing">进行中</option>
              <option value="paused">已暂停</option>
              <option value="ended">已结束</option>
            </select>
          </label>
          <div className="filter-buttons">
            <button className="secondary-action" type="button" onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}>
              重置
            </button>
            <button className="primary-action" type="button">
              查询
            </button>
          </div>
        </div>
      </div>

      {modalOpen ? (
        <Modal title={editingEventId ? "编辑展会" : "新增展会"} onClose={() => {
          setModalOpen(false);
          cancelEditEvent();
        }}>
          <form
            className="modal-form"
            onSubmit={async (event) => {
              await onSubmitEvent(event);
              setModalOpen(false);
            }}
          >
            <Field label="展会名称" required value={form.name} onChange={(name) => setForm({ ...form, name })} />
            <Field label="城市" value={form.city} onChange={(city) => setForm({ ...form, city })} />
            <Field label="场馆" value={form.venue} onChange={(venue) => setForm({ ...form, venue })} />
            <Field label="开始日期" required type="date" value={form.start_date} onChange={(start_date) => setForm({ ...form, start_date })} />
            <Field label="结束日期" required type="date" value={form.end_date} onChange={(end_date) => setForm({ ...form, end_date })} />
            <div className="modal-actions">
              <button className="secondary-action" type="button" onClick={() => {
                setModalOpen(false);
                cancelEditEvent();
              }}>
                取消
              </button>
              <button className="primary-action" type="submit" disabled={saving === "event"}>
                {saving === "event" ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
                提交
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      <div className="table-summary">
        <div className="list-heading-actions">
          <button
            className="primary-action"
            type="button"
            onClick={() => {
              cancelEditEvent();
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            新增展会
          </button>
          <span>共 {events.length} 个活动</span>
        </div>
        <span>当前显示 {filteredEvents.length} 个</span>
      </div>

      <div className="event-table-wrap">
        {pagedEvents.length === 0 ? (
          <EmptyState text="暂无展会活动" />
        ) : (
          <table className="event-table">
            <thead>
              <tr>
                <th>展会活动</th>
                <th>状态</th>
                <th>时间</th>
                <th>H5 收集地址</th>
                <th>二维码</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {pagedEvents.map((event) => {
                const scanUrl = scanUrlFor(event.id);
                const status = effectiveEventStatus(event);
                return (
                  <tr key={event.id}>
                    <td>
                      <strong>{event.name}</strong>
                      <span>{[event.city, event.venue].filter(Boolean).join(" · ") || "未填写地点"}</span>
                    </td>
                    <td>
                      <span className={`status-pill ${eventStatusTone(status)}`}>{eventStatusLabel(status)}</span>
                    </td>
                    <td>{eventDateRange(event)}</td>
                    <td>
                      <code className="event-url">{scanUrl}</code>
                    </td>
                    <td>
                      <div className="event-qr-mini">
                        <QrSvg value={scanUrl} label={`${event.name} 二维码`} />
                      </div>
                    </td>
                    <td>
                      <div className="table-actions align-right">
                        <Link className="icon-text-button" href={`/scan/${event.id}`} target="_blank">
                          <Eye size={14} />
                          查看
                        </Link>
                        <button type="button" onClick={() => editEvent(event)}>
                          <Edit3 size={14} />
                          编辑
                        </button>
                        <button type="button" onClick={() => copyScanUrl(event.id)}>
                          <Copy size={14} />
                          {copiedId === event.id ? "已复制" : "复制"}
                        </button>
                        <MoreActions>
                          {event.status === "paused" ? (
                            <button type="button" onClick={() => changeEventStatus(event, "active")}>
                              重启
                            </button>
                          ) : (
                            <button type="button" onClick={() => changeEventStatus(event, "paused")}>
                              暂停
                            </button>
                          )}
                          <button type="button" onClick={() => changeEventStatus(event, "ended")}>
                            结束
                          </button>
                          <button className="danger" type="button" onClick={() => deleteEvent(event)}>
                            删除
                          </button>
                        </MoreActions>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} total={filteredEvents.length} pageSize={pageSize} onPageChange={setPage} />
    </>
  );
}

function effectiveEventStatus(event: EventRow): "not_started" | "ongoing" | "paused" | "ended" {
  if (event.status === "paused" || event.status === "ended" || event.status === "active") {
    return event.status === "active" ? "ongoing" : event.status;
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = event.start_date ? new Date(event.start_date) : null;
  const end = event.end_date ? new Date(event.end_date) : null;
  start?.setHours(0, 0, 0, 0);
  end?.setHours(0, 0, 0, 0);
  if (start && today < start) {
    return "not_started";
  }
  if (end && today > end) {
    return "ended";
  }
  if (start || end) {
    return "ongoing";
  }
  return "not_started";
}

function eventStatusLabel(status: ReturnType<typeof effectiveEventStatus>) {
  const labels = {
    not_started: "未开始",
    ongoing: "进行中",
    paused: "已暂停",
    ended: "已结束",
  };
  return labels[status];
}

function eventStatusTone(status: ReturnType<typeof effectiveEventStatus>) {
  const tones = {
    not_started: "blue",
    ongoing: "green",
    paused: "amber",
    ended: "red",
  };
  return tones[status];
}

function eventDateRange(event: EventRow) {
  if (!event.start_date && !event.end_date) {
    return "未填写日期";
  }
  return [event.start_date ?? "未填写开始", event.end_date ?? "未填写结束"].join(" 至 ");
}

function LeadList({
  leads,
  events,
  form,
  setForm,
  saving,
  createManualLead,
  updateLead,
  deleteLead,
  createFollowUp,
  createRegistration,
}: {
  leads: Lead[];
  events: EventRow[];
  form: LeadFormState;
  setForm: (value: LeadFormState) => void;
  saving: string | null;
  createManualLead: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  updateLead: (leadId: string, form: LeadFormState) => Promise<void>;
  deleteLead: (lead: Lead) => Promise<void>;
  createFollowUp: (lead: Lead, form: FollowUpFormState) => Promise<void>;
  createRegistration: (lead: Lead, form: RegistrationFormState) => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [viewingLead, setViewingLead] = useState<Lead | null>(null);
  const [followUpLead, setFollowUpLead] = useState<Lead | null>(null);
  const [registrationLead, setRegistrationLead] = useState<Lead | null>(null);
  const [followUpForm, setFollowUpForm] = useState<FollowUpFormState>(initialFollowUpForm);
  const [registrationForm, setRegistrationForm] = useState<RegistrationFormState>(initialRegistrationForm);
  const [leadFollowUps, setLeadFollowUps] = useState<FollowUp[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const filteredLeads = leads.filter((lead) => {
    const keyword = query.trim().toLowerCase();
    const matchesKeyword =
      !keyword ||
      [lead.company_name, lead.contact_name, lead.contact_phone, lead.project_name]
        .some((value) => (value ?? "").toLowerCase().includes(keyword));
    const matchesStatus = statusFilter === "all" || lead.ai_status === statusFilter || lead.manual_status === statusFilter;
    return matchesKeyword && matchesStatus;
  });
  const pageSize = 8;
  const pagedLeads = filteredLeads.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, leads.length]);

  function closeLeadModal() {
    setModalOpen(false);
    setEditingLead(null);
    setForm(initialLeadForm);
  }

  function openEditLead(lead: Lead) {
    setEditingLead(lead);
    setForm({
      source: lead.source || "",
      name: lead.contact_name,
      phone: lead.contact_phone,
      company_name: lead.company_name,
      company_address: lead.company_address,
      has_project: lead.has_project,
      project_name: lead.project_name ?? "",
      project_address: lead.project_address ?? "",
      contractor_name: lead.contractor_name ?? "",
      budget_amount: lead.budget_amount ? String(lead.budget_amount) : "",
    });
    setModalOpen(true);
  }

  async function openLeadDetail(lead: Lead) {
    setViewingLead(lead);
    try {
      const rows = await request<FollowUp[]>(`/api/v1/leads/${lead.id}/follow-ups`);
      setLeadFollowUps(rows);
    } catch {
      setLeadFollowUps([]);
    }
  }

  function openFollowUp(lead: Lead) {
    setFollowUpLead(lead);
    setFollowUpForm(initialFollowUpForm);
  }

  function openRegistration(lead: Lead) {
    setRegistrationLead(lead);
    setRegistrationForm(registrationFormFromLead(lead));
  }

  return (
    <>
      <div className="list-filter-panel">
        <div className="event-toolbar-actions">
          <label className="field compact-field">
            <span>查询</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="客户 / 联系人 / 电话 / 项目" />
          </label>
          <label className="field compact-field">
            <span>状态</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">全部</option>
              <option value="new">新线索</option>
              <option value="project_identified">识别到项目</option>
              <option value="converted_to_opportunity">已转商机</option>
              <option value="potential_customer">潜在客户</option>
            </select>
          </label>
          <div className="filter-buttons">
            <button className="secondary-action" type="button" onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}>
              重置
            </button>
            <button className="primary-action" type="button">
              查询
            </button>
          </div>
        </div>
      </div>

      {modalOpen ? (
        <Modal title={editingLead ? "编辑线索" : "新增线索"} onClose={closeLeadModal}>
          <LeadForm
            form={form}
            setForm={setForm}
            saving={saving === "manual-lead" || saving === `lead-edit-${editingLead?.id}`}
            onSubmit={async (event) => {
              if (editingLead) {
                event.preventDefault();
                await updateLead(editingLead.id, form);
              } else {
                await createManualLead(event);
              }
              closeLeadModal();
            }}
          />
        </Modal>
      ) : null}

      {viewingLead ? (
        <Modal title="查看线索" onClose={() => setViewingLead(null)}>
          <LeadDetail lead={viewingLead} events={events} followUps={leadFollowUps} />
        </Modal>
      ) : null}

      {followUpLead ? (
        <Modal title="填写跟进记录" onClose={() => setFollowUpLead(null)}>
          <FollowUpForm
            form={followUpForm}
            setForm={setFollowUpForm}
            saving={saving === `follow-${followUpLead.id}`}
            onSubmit={async (event) => {
              event.preventDefault();
              await createFollowUp(followUpLead, followUpForm);
              setFollowUpLead(null);
            }}
          />
        </Modal>
      ) : null}

      {registrationLead ? (
        <Modal title="项目报备" onClose={() => setRegistrationLead(null)}>
          <ProjectRegistrationForm
            form={registrationForm}
            setForm={setRegistrationForm}
            saving={saving === `registration-${registrationLead.id}`}
            onSubmit={async (event) => {
              event.preventDefault();
              await createRegistration(registrationLead, registrationForm);
              setRegistrationLead(null);
            }}
          />
        </Modal>
      ) : null}

      <div className="table-summary">
        <div className="list-heading-actions">
          <button className="primary-action" type="button" onClick={() => {
            setForm(initialLeadForm);
            setEditingLead(null);
            setModalOpen(true);
          }}>
            <Plus size={16} />
            新增线索
          </button>
          <span>共 {leads.length} 条线索</span>
        </div>
        <span>当前显示 {filteredLeads.length} 条</span>
      </div>
      <div className="event-table-wrap">
        {pagedLeads.length === 0 ? (
          <EmptyState text="暂无线索" />
        ) : (
          <table className="event-table">
            <thead>
              <tr>
                <th>客户信息</th>
                <th>来源</th>
                <th>项目</th>
                <th>状态</th>
                <th>金额</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {pagedLeads.map((lead) => {
                const sla = leadSlaInfo(lead);
                return (
                  <tr key={lead.id}>
                    <td>
                      <strong>{lead.company_name}</strong>
                      <span>{lead.contact_name} · {lead.contact_phone}</span>
                    </td>
                    <td>{leadSourceLabel(lead, events)}</td>
                    <td>
                      <strong>{lead.project_name || "未填写项目名称"}</strong>
                      <span>{lead.project_address || lead.company_address}</span>
                    </td>
                    <td>
                      <span className="status-pill blue">{statusLabel(lead.ai_status)}</span>
                      <span className={`status-pill ${sla.tone}`}>{sla.label}</span>
                    </td>
                    <td>{formatMoney(lead.budget_amount)}</td>
                    <td>
                      <div className="table-actions align-right">
                        <button type="button" onClick={() => openLeadDetail(lead)}>
                          <Eye size={14} />
                          查看
                        </button>
                        <button type="button" onClick={() => openRegistration(lead)} disabled={saving === `registration-${lead.id}`}>
                          <ClipboardCheck size={14} />
                          报备
                        </button>
                        <button type="button" onClick={() => openEditLead(lead)}>
                          <Edit3 size={14} />
                          编辑
                        </button>
                        <MoreActions>
                          <button type="button" onClick={() => openFollowUp(lead)} disabled={saving === `follow-${lead.id}`}>
                            跟进
                          </button>
                          <button className="danger" type="button" onClick={() => deleteLead(lead)} disabled={saving === `lead-delete-${lead.id}`}>
                            删除
                          </button>
                        </MoreActions>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} total={filteredLeads.length} pageSize={pageSize} onPageChange={setPage} />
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
      <label className="field">
        <span>来源 <b>*</b></span>
        <select required value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value })}>
          <option value="">请选择客户来源</option>
          {leadSourceOptions.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </label>
      <Field label="姓名" required value={form.name} onChange={(name) => setForm({ ...form, name })} />
      <Field label="联系电话" required value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
      <Field label="公司名称" required value={form.company_name} onChange={(company_name) => setForm({ ...form, company_name })} />
      <Field label="公司地址" required value={form.company_address} onChange={(company_address) => setForm({ ...form, company_address })} />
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

function FollowUpForm({
  form,
  setForm,
  saving,
  onSubmit,
}: {
  form: FollowUpFormState;
  setForm: (value: FollowUpFormState) => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <form className="modal-form" onSubmit={onSubmit}>
      <label className="field">
        <span>跟进方式 <b>*</b></span>
        <select required value={form.channel} onChange={(event) => setForm({ ...form, channel: event.target.value })}>
          <option value="phone">电话</option>
          <option value="wechat">微信</option>
          <option value="visit">拜访</option>
          <option value="email">邮件</option>
        </select>
      </label>
      <Field label="下次跟进时间" type="datetime-local" value={form.next_follow_up_at} onChange={(next_follow_up_at) => setForm({ ...form, next_follow_up_at })} />
      <TextAreaField label="跟进内容" required value={form.summary} onChange={(summary) => setForm({ ...form, summary })} />
      <TextAreaField label="下一步动作" value={form.next_action} onChange={(next_action) => setForm({ ...form, next_action })} />
      <div className="modal-actions">
        <button className="primary-action" type="submit" disabled={saving}>
          {saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
          提交
        </button>
      </div>
    </form>
  );
}

function ProjectRegistrationForm({
  form,
  setForm,
  saving,
  onSubmit,
}: {
  form: RegistrationFormState;
  setForm: (value: RegistrationFormState) => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <form className="modal-form" onSubmit={onSubmit}>
      <Field label="项目名称" required value={form.project_name} onChange={(project_name) => setForm({ ...form, project_name })} />
      <Field label="项目联系人" required value={form.project_contact_name} onChange={(project_contact_name) => setForm({ ...form, project_contact_name })} />
      <Field label="项目地址" required value={form.project_address} onChange={(project_address) => setForm({ ...form, project_address })} />
      <Field label="详细地址" value={form.project_detail_address} onChange={(project_detail_address) => setForm({ ...form, project_detail_address })} />
      <Field label="联系电话" required value={form.project_contact_phone} onChange={(project_contact_phone) => setForm({ ...form, project_contact_phone })} />
      <label className="field">
        <span>项目来源 <b>*</b></span>
        <select required value={form.project_source} onChange={(event) => setForm({ ...form, project_source: event.target.value })}>
          <option value="">请选择项目来源</option>
          <option value="线索转报备">线索转报备</option>
          <option value="展会留存文件信息">展会留存文件信息</option>
          <option value="官网咨询">官网咨询</option>
          <option value="客户推荐">客户推荐</option>
          <option value="其他">其他</option>
        </select>
      </label>
      <label className="field">
        <span>业务类型 <b>*</b></span>
        <select required value={form.business_type} onChange={(event) => setForm({ ...form, business_type: event.target.value })}>
          <option value="">请选择业务类型</option>
          <option value="照明">照明</option>
          <option value="全屋智能">全屋智能</option>
          <option value="安防">安防</option>
          <option value="能源管理">能源管理</option>
        </select>
      </label>
      <Field label="设计方" required value={form.designer_name} onChange={(designer_name) => setForm({ ...form, designer_name })} />
      <Field label="业主方" required value={form.proprietor_name} onChange={(proprietor_name) => setForm({ ...form, proprietor_name })} />
      <Field label="承办方" required value={form.contractor_name} onChange={(contractor_name) => setForm({ ...form, contractor_name })} />
      <Field label="预算金额" value={form.budget_amount} onChange={(budget_amount) => setForm({ ...form, budget_amount })} />
      <Field label="方案范围" value={form.solution_scope} onChange={(solution_scope) => setForm({ ...form, solution_scope })} />
      <TextAreaField label="项目说明" value={form.project_description} onChange={(project_description) => setForm({ ...form, project_description })} />
      <div className="modal-actions">
        <button className="primary-action" type="submit" disabled={saving}>
          {saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
          提交报备
        </button>
      </div>
    </form>
  );
}

function LeadDetail({ lead, events, followUps }: { lead: Lead; events: EventRow[]; followUps: FollowUp[] }) {
  return (
    <div className="detail-panel">
      <DetailGrid
        items={[
          ["客户名称", lead.company_name],
          ["联系人", lead.contact_name],
          ["联系电话", lead.contact_phone],
          ["来源", leadSourceLabel(lead, events)],
          ["公司地址", lead.company_address],
          ["项目名称", lead.project_name || "未填写"],
          ["项目地址", lead.project_address || "未填写"],
          ["预算金额", formatMoney(lead.budget_amount)],
          ["状态", statusLabel(lead.ai_status)],
        ]}
      />
      <h3>跟进记录</h3>
      <Timeline
        items={followUps.map((item) => ({
          title: item.summary,
          meta: `${item.channel} / ${formatDate(item.created_at)}`,
          description: item.next_action || "未填写下一步动作",
        }))}
        emptyText="暂无跟进记录"
      />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="field">
      <span>{label} {required ? <b>*</b> : null}</span>
      <input required={required} type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}) {
  return (
    <label className="field field-wide">
      <span>{label} {required ? <b>*</b> : null}</span>
      <textarea required={required} value={value} onChange={(event) => onChange(event.target.value)} rows={4} />
    </label>
  );
}

function DetailGrid({ items }: { items: Array<[string, React.ReactNode]> }) {
  return (
    <div className="detail-grid">
      {items.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <strong>{value || "未填写"}</strong>
        </div>
      ))}
    </div>
  );
}

function Timeline({
  items,
  emptyText,
}: {
  items: Array<{ title: string; meta?: string; description?: string }>;
  emptyText: string;
}) {
  if (items.length === 0) {
    return <EmptyState text={emptyText} />;
  }
  return (
    <div className="timeline-list">
      {items.map((item, index) => (
        <div className="timeline-item" key={`${item.title}-${index}`}>
          <strong>{item.title}</strong>
          {item.meta ? <span>{item.meta}</span> : null}
          {item.description ? <p>{item.description}</p> : null}
        </div>
      ))}
    </div>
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
  createFollowUp: (lead: Lead, form: FollowUpFormState) => Promise<void>;
  createRegistration: (lead: Lead, form: RegistrationFormState) => Promise<void>;
}) {
  const [followUpLead, setFollowUpLead] = useState<Lead | null>(null);
  const [registrationLead, setRegistrationLead] = useState<Lead | null>(null);
  const [followUpForm, setFollowUpForm] = useState<FollowUpFormState>(initialFollowUpForm);
  const [registrationForm, setRegistrationForm] = useState<RegistrationFormState>(initialRegistrationForm);

  if (leads.length === 0) {
    return <EmptyState text="暂无线索" />;
  }
  return (
    <>
      {followUpLead ? (
        <Modal title="填写跟进记录" onClose={() => setFollowUpLead(null)}>
          <FollowUpForm
            form={followUpForm}
            setForm={setFollowUpForm}
            saving={saving === `follow-${followUpLead.id}`}
            onSubmit={async (event) => {
              event.preventDefault();
              await createFollowUp(followUpLead, followUpForm);
              setFollowUpLead(null);
            }}
          />
        </Modal>
      ) : null}
      {registrationLead ? (
        <Modal title="项目报备" onClose={() => setRegistrationLead(null)}>
          <ProjectRegistrationForm
            form={registrationForm}
            setForm={setRegistrationForm}
            saving={saving === `registration-${registrationLead.id}`}
            onSubmit={async (event) => {
              event.preventDefault();
              await createRegistration(registrationLead, registrationForm);
              setRegistrationLead(null);
            }}
          />
        </Modal>
      ) : null}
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
                <button onClick={() => {
                  setFollowUpLead(lead);
                  setFollowUpForm(initialFollowUpForm);
                }} disabled={saving === `follow-${lead.id}`}>
                  {saving === `follow-${lead.id}` ? <Loader2 className="spin" size={15} /> : <Phone size={15} />}
                  跟进
                </button>
                <button onClick={() => {
                  setRegistrationLead(lead);
                  setRegistrationForm(registrationFormFromLead(lead));
                }} disabled={saving === `registration-${lead.id}`}>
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
    </>
  );
}

function RegistrationList({
  registrations,
  saving,
  reviewRegistration,
}: {
  registrations: Registration[];
  saving: string | null;
  reviewRegistration: (registration: Registration, form: ReviewFormState) => Promise<void>;
}) {
  const [viewingRegistration, setViewingRegistration] = useState<Registration | null>(null);
  const [reviewingRegistration, setReviewingRegistration] = useState<Registration | null>(null);
  const [reviewForm, setReviewForm] = useState<ReviewFormState>(initialReviewForm);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const filteredRegistrations = registrations.filter((registration) => {
    const keyword = query.trim().toLowerCase();
    const matchesKeyword =
      !keyword ||
      [registration.project_name, registration.project_address, registration.contractor_name]
        .some((value) => (value ?? "").toLowerCase().includes(keyword));
    const matchesStatus = statusFilter === "all" || registration.status === statusFilter;
    return matchesKeyword && matchesStatus;
  });
  const pageSize = 8;
  const pagedRegistrations = filteredRegistrations.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, registrations.length]);

  return (
    <>
      {viewingRegistration ? (
        <Modal title="查看项目字段" onClose={() => setViewingRegistration(null)}>
          <RegistrationDetail registration={viewingRegistration} />
        </Modal>
      ) : null}

      {reviewingRegistration ? (
        <Modal title="项目审核" onClose={() => setReviewingRegistration(null)}>
          <ReviewRegistrationForm
            form={reviewForm}
            setForm={setReviewForm}
            saving={saving === `review-${reviewingRegistration.id}`}
            onSubmit={async (event) => {
              event.preventDefault();
              await reviewRegistration(reviewingRegistration, reviewForm);
              setReviewingRegistration(null);
            }}
          />
        </Modal>
      ) : null}

      <div className="list-filter-panel">
        <div className="event-toolbar-actions">
          <label className="field compact-field">
            <span>查询</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="项目 / 地址 / 承办方" />
          </label>
          <label className="field compact-field">
            <span>状态</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">全部</option>
              <option value="draft">草稿</option>
              <option value="submitted">待审核</option>
              <option value="approved">已通过</option>
              <option value="rejected">未通过</option>
            </select>
          </label>
          <div className="filter-buttons">
            <button className="secondary-action" type="button" onClick={() => {
              setQuery("");
              setStatusFilter("all");
            }}>
              重置
            </button>
            <button className="primary-action" type="button">
              查询
            </button>
          </div>
        </div>
      </div>
      <div className="table-summary">
        <span>共 {registrations.length} 个项目</span>
        <span>当前显示 {filteredRegistrations.length} 个</span>
      </div>
      <div className="event-table-wrap">
        {pagedRegistrations.length === 0 ? (
          <EmptyState text="暂无项目报备" />
        ) : (
          <table className="event-table">
            <thead>
              <tr>
                <th>项目</th>
                <th>承办方</th>
                <th>金额</th>
                <th>状态</th>
                <th>审核信息</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {pagedRegistrations.map((registration) => {
                const duplicateCount = registration.duplicate_check_result?.possible_duplicates?.length ?? 0;
                const sla = registrationSlaInfo(registration);
                return (
                  <tr key={registration.id}>
                    <td>
                      <strong>{registration.project_name}</strong>
                      <span>{registration.project_address}</span>
                    </td>
                    <td>{registration.contractor_name}</td>
                    <td>{formatMoney(registration.budget_amount)}</td>
                    <td>
                      <span className={`status-pill ${registrationStatusTone(registration.status)}`}>
                        {statusLabel(registration.status)}
                      </span>
                      <span className={`status-pill ${sla.tone}`}>{sla.label}</span>
                    </td>
                    <td>
                      <strong>{duplicateCount > 0 ? `疑似重复 ${duplicateCount} 条` : "未发现明确重复报备"}</strong>
                      <span>提交：{formatDate(registration.submitted_at)}</span>
                      <span>审核：{formatDate(registration.reviewed_at)}</span>
                    </td>
                    <td>
                      <div className="table-actions align-right">
                        <button
                          type="button"
                          onClick={() => setViewingRegistration(registration)}
                        >
                          <Eye size={14} />
                          查看
                        </button>
                        {registration.status === "submitted" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewingRegistration(registration);
                              setReviewForm(initialReviewForm);
                            }}
                            disabled={saving === `review-${registration.id}`}
                          >
                            <Check size={14} />
                            审核
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} total={filteredRegistrations.length} pageSize={pageSize} onPageChange={setPage} />
    </>
  );
}

function RegistrationDetail({ registration }: { registration: Registration }) {
  return (
    <div className="detail-panel">
      <DetailGrid
        items={[
          ["项目名称", registration.project_name],
          ["项目联系人", registration.project_contact_name],
          ["联系电话", registration.project_contact_phone],
          ["项目地址", registration.project_address],
          ["详细地址", registration.project_detail_address],
          ["项目来源", registration.project_source],
          ["业务类型", registration.business_type],
          ["设计方", registration.designer_name],
          ["业主方", registration.proprietor_name],
          ["承办方", registration.contractor_name],
          ["预算金额", formatMoney(registration.budget_amount)],
          ["方案范围", registration.solution_scope],
          ["项目说明", registration.project_description],
          ["报备状态", statusLabel(registration.status)],
        ]}
      />
    </div>
  );
}

function ReviewRegistrationForm({
  form,
  setForm,
  saving,
  onSubmit,
}: {
  form: ReviewFormState;
  setForm: (value: ReviewFormState) => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <form className="modal-form" onSubmit={onSubmit}>
      <label className="field">
        <span>审核结论 <b>*</b></span>
        <select required value={form.decision} onChange={(event) => setForm({ ...form, decision: event.target.value as ReviewFormState["decision"] })}>
          <option value="approved">通过</option>
          <option value="rejected">不通过</option>
        </select>
      </label>
      <TextAreaField label="审核意见" value={form.comment} onChange={(comment) => setForm({ ...form, comment })} />
      <div className="modal-actions">
        <button className="primary-action" type="submit" disabled={saving}>
          {saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
          提交审核
        </button>
      </div>
    </form>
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
  convertToCustomer: (opportunity: Opportunity, form: CustomerFormState) => Promise<void>;
}) {
  const [convertingOpportunity, setConvertingOpportunity] = useState<Opportunity | null>(null);
  const [customerForm, setCustomerForm] = useState<CustomerFormState>(initialCustomerForm);
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [page, setPage] = useState(1);
  const filteredOpportunities = opportunities.filter((opportunity) => {
    const keyword = query.trim().toLowerCase();
    const matchesKeyword = !keyword || opportunity.name.toLowerCase().includes(keyword);
    const matchesStage = stageFilter === "all" || normalizedOpportunityStage(opportunity.stage) === stageFilter;
    return matchesKeyword && matchesStage;
  });
  const pageSize = 8;
  const pagedOpportunities = filteredOpportunities.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, stageFilter, opportunities.length]);

  return (
    <>
      {convertingOpportunity ? (
        <Modal title="转客户" onClose={() => setConvertingOpportunity(null)}>
          <CustomerForm
            form={customerForm}
            setForm={setCustomerForm}
            saving={saving === `customer-${convertingOpportunity.id}`}
            onSubmit={async (event) => {
              event.preventDefault();
              await convertToCustomer(convertingOpportunity, customerForm);
              setConvertingOpportunity(null);
            }}
          />
        </Modal>
      ) : null}

      <div className="list-filter-panel">
        <div className="event-toolbar-actions">
          <label className="field compact-field">
            <span>查询</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="商机名称" />
          </label>
          <label className="field compact-field">
            <span>阶段</span>
            <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}>
              <option value="all">全部</option>
              {opportunityStages.map((stage) => (
                <option key={stage.id} value={stage.id}>{stage.label}</option>
              ))}
            </select>
          </label>
          <div className="filter-buttons">
            <button className="secondary-action" type="button" onClick={() => {
              setQuery("");
              setStageFilter("all");
            }}>
              重置
            </button>
            <button className="primary-action" type="button">
              查询
            </button>
          </div>
        </div>
      </div>
      <div className="table-summary">
        <span>共 {opportunities.length} 个商机</span>
        <span>当前显示 {filteredOpportunities.length} 个</span>
      </div>
      <div className="event-table-wrap">
        {pagedOpportunities.length === 0 ? (
          <EmptyState text="暂无商机" />
        ) : (
          <table className="event-table">
            <thead>
              <tr>
                <th>商机名称</th>
                <th>阶段</th>
                <th>预计金额</th>
                <th>推进条件</th>
                <th>阶段进度</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {pagedOpportunities.map((opportunity) => {
                const currentIndex = opportunityStageIndex(opportunity.stage);
                const nextStage = nextOpportunityStage(opportunity.stage);
                const canConvert = normalizedOpportunityStage(opportunity.stage) === "contract_ready" || opportunity.contract_ready;
                return (
                  <tr key={opportunity.id}>
                    <td>
                      <strong>{opportunity.name}</strong>
                      <span>赢率 {Number(opportunity.probability ?? 0) * 100}%</span>
                    </td>
                    <td>
                      <span className="status-pill green">{statusLabel(opportunity.stage)}</span>
                    </td>
                    <td>{formatMoney(opportunity.estimated_amount)}</td>
                    <td>
                      <span>{opportunity.solution_confirmed ? "方案已明确" : "方案待明确"}</span>
                      <span>{opportunity.contract_ready ? "合同已准备" : "合同待准备"}</span>
                    </td>
                    <td>
                      <div className="table-stage-track" aria-label="商机阶段">
                        {opportunityStages.map((stage, index) => (
                          <span className={index <= currentIndex ? "active" : ""} key={stage.id}>
                            {stage.label}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <div className="table-actions align-right">
                        <button
                          type="button"
                          onClick={() => advanceOpportunityStage(opportunity)}
                          disabled={!nextStage || Boolean(opportunity.customer_id) || saving === `stage-${opportunity.id}`}
                        >
                          {saving === `stage-${opportunity.id}` ? <Loader2 className="spin" size={14} /> : <ChevronRight size={14} />}
                          推进
                        </button>
                        <MoreActions>
                          <button
                            type="button"
                            onClick={() => {
                              setConvertingOpportunity(opportunity);
                              setCustomerForm(customerFormFromOpportunity(opportunity));
                            }}
                            disabled={!canConvert || Boolean(opportunity.customer_id) || saving === `customer-${opportunity.id}`}
                          >
                            转客户
                          </button>
                        </MoreActions>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} total={filteredOpportunities.length} pageSize={pageSize} onPageChange={setPage} />
    </>
  );
}

function CustomerForm({
  form,
  setForm,
  saving,
  onSubmit,
}: {
  form: CustomerFormState;
  setForm: (value: CustomerFormState) => void;
  saving: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  return (
    <form className="modal-form" onSubmit={onSubmit}>
      <Field label="客户全称" required value={form.name} onChange={(name) => setForm({ ...form, name })} />
      <Field label="法人代表" required value={form.legal_representative} onChange={(legal_representative) => setForm({ ...form, legal_representative })} />
      <Field label="客户简称" value={form.short_name} onChange={(short_name) => setForm({ ...form, short_name })} />
      <label className="field">
        <span>通用币种 <b>*</b></span>
        <select required value={form.common_currency} onChange={(event) => setForm({ ...form, common_currency: event.target.value })}>
          <option value="CNY">人民币 CNY</option>
          <option value="USD">美元 USD</option>
          <option value="EUR">欧元 EUR</option>
        </select>
      </label>
      <Field label="注册资金(万元)" required value={form.registered_capital} onChange={(registered_capital) => setForm({ ...form, registered_capital })} />
      <label className="field">
        <span>注册资金币种 <b>*</b></span>
        <select required value={form.registered_capital_currency} onChange={(event) => setForm({ ...form, registered_capital_currency: event.target.value })}>
          <option value="CNY">人民币 CNY</option>
          <option value="USD">美元 USD</option>
          <option value="EUR">欧元 EUR</option>
        </select>
      </label>
      <Field label="联系人" required value={form.contact_name} onChange={(contact_name) => setForm({ ...form, contact_name })} />
      <Field label="职务" required value={form.contact_title} onChange={(contact_title) => setForm({ ...form, contact_title })} />
      <Field label="联系电话" required value={form.contact_phone} onChange={(contact_phone) => setForm({ ...form, contact_phone })} />
      <Field label="邮箱" value={form.contact_email} onChange={(contact_email) => setForm({ ...form, contact_email })} />
      <Field label="联系地址" required value={form.contact_region} onChange={(contact_region) => setForm({ ...form, contact_region })} />
      <Field label="联系-详细地址" required value={form.contact_detail_address} onChange={(contact_detail_address) => setForm({ ...form, contact_detail_address })} />
      <Field label="注册地址" required value={form.registered_region} onChange={(registered_region) => setForm({ ...form, registered_region })} />
      <Field label="注册-详细地址" required value={form.registered_detail_address} onChange={(registered_detail_address) => setForm({ ...form, registered_detail_address })} />
      <Field label="营业执照" value={form.business_license_url} onChange={(business_license_url) => setForm({ ...form, business_license_url })} />
      <label className="field">
        <span>业务员 <b>*</b></span>
        <select required value={form.owner_name} onChange={(event) => setForm({ ...form, owner_name: event.target.value })}>
          <option value="">请选择业务员</option>
          <option value="张明">张明</option>
          <option value="李娜">李娜</option>
          <option value="王强">王强</option>
        </select>
      </label>
      <div className="modal-actions">
        <button className="primary-action" type="submit" disabled={saving}>
          {saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
          提交
        </button>
      </div>
    </form>
  );
}

function CustomerDetail({ customer, lifecycleItems }: { customer: Customer; lifecycleItems: LifecycleItem[] }) {
  return (
    <div className="detail-panel">
      <DetailGrid
        items={[
          ["客户全称", customer.name],
          ["客户简称", customer.short_name],
          ["法人代表", customer.legal_representative],
          ["联系人", customer.contact_name],
          ["联系电话", customer.contact_phone],
          ["业务员", customer.owner_name],
          ["联系地址", customer.contact_detail_address || customer.company_address],
          ["注册地址", customer.registered_detail_address],
          ["合作状态", statusLabel(customer.cooperation_status)],
        ]}
      />
      <h3>全生命周期</h3>
      <Timeline
        items={lifecycleItems.map((item) => ({
          title: item.title,
          meta: `${statusLabel(item.status)} / ${formatDate(item.occurred_at)}`,
          description: item.description,
        }))}
        emptyText="暂无生命周期记录"
      />
    </div>
  );
}

function CustomerList({
  customers,
  potentialCustomers,
  saving,
  updateCustomer,
}: {
  customers: Customer[];
  potentialCustomers: PotentialCustomer[];
  saving: string | null;
  updateCustomer: (customer: Customer, form: CustomerFormState) => Promise<void>;
}) {
  const [viewingCustomer, setViewingCustomer] = useState<Customer | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [reassigningCustomer, setReassigningCustomer] = useState<Customer | null>(null);
  const [customerForm, setCustomerForm] = useState<CustomerFormState>(initialCustomerForm);
  const [lifecycleItems, setLifecycleItems] = useState<LifecycleItem[]>([]);
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const filteredCustomers = customers.filter((customer) => {
    const keyword = query.trim().toLowerCase();
    return !keyword || [customer.name, customer.company_address].some((value) => (value ?? "").toLowerCase().includes(keyword));
  });
  const filteredPotentialCustomers = potentialCustomers.filter((customer) => {
    const keyword = query.trim().toLowerCase();
    return !keyword || [customer.name, customer.project_name, customer.reason].some((value) => (value ?? "").toLowerCase().includes(keyword));
  });
  const customerRows = [
    ...((typeFilter === "all" || typeFilter === "customer")
      ? filteredCustomers.map((customer) => ({
          raw: customer,
          id: customer.id,
          name: customer.name,
          type: "合作客户",
          status: customer.cooperation_status,
          address: customer.company_address || "未填写地址",
          note: "已转合作客户",
        }))
      : []),
    ...((typeFilter === "all" || typeFilter === "potential")
      ? filteredPotentialCustomers.map((customer) => ({
          raw: customer,
          id: customer.id,
          name: customer.name,
          type: "潜在客户",
          status: customer.status,
          address: customer.project_name || "未填写项目",
          note: customer.reason,
        }))
      : []),
  ];
  const pageSize = 8;
  const pagedCustomerRows = customerRows.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, typeFilter, customers.length, potentialCustomers.length]);

  async function openCustomerDetail(customer: Customer) {
    setViewingCustomer(customer);
    try {
      const data = await request<{ customer: Customer; items: LifecycleItem[] }>(`/api/v1/customers/${customer.id}/lifecycle`);
      setLifecycleItems(data.items);
    } catch {
      setLifecycleItems([]);
    }
  }

  return (
    <>
      {viewingCustomer ? (
        <Modal title="客户全生命周期" onClose={() => setViewingCustomer(null)}>
          <CustomerDetail customer={viewingCustomer} lifecycleItems={lifecycleItems} />
        </Modal>
      ) : null}

      {editingCustomer ? (
        <Modal title="编辑客户" onClose={() => setEditingCustomer(null)}>
          <CustomerForm
            form={customerForm}
            setForm={setCustomerForm}
            saving={saving === `customer-edit-${editingCustomer.id}`}
            onSubmit={async (event) => {
              event.preventDefault();
              await updateCustomer(editingCustomer, customerForm);
              setEditingCustomer(null);
            }}
          />
        </Modal>
      ) : null}

      {reassigningCustomer ? (
        <Modal title="重新分配业务员" onClose={() => setReassigningCustomer(null)}>
          <form className="modal-form" onSubmit={async (event) => {
            event.preventDefault();
            await updateCustomer(reassigningCustomer, customerForm);
            setReassigningCustomer(null);
          }}>
            <label className="field">
              <span>业务员 <b>*</b></span>
              <select required value={customerForm.owner_name} onChange={(event) => setCustomerForm({ ...customerForm, owner_name: event.target.value })}>
                <option value="">请选择业务员</option>
                <option value="张明">张明</option>
                <option value="李娜">李娜</option>
                <option value="王强">王强</option>
              </select>
            </label>
            <div className="modal-actions">
              <button className="primary-action" type="submit" disabled={saving === `customer-edit-${reassigningCustomer.id}`}>
                提交
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      <div className="list-filter-panel">
        <div className="event-toolbar-actions">
          <label className="field compact-field">
            <span>查询</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="客户 / 地址 / 项目" />
          </label>
          <label className="field compact-field">
            <span>类型</span>
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              <option value="all">全部</option>
              <option value="customer">合作客户</option>
              <option value="potential">潜在客户</option>
            </select>
          </label>
          <div className="filter-buttons">
            <button className="secondary-action" type="button" onClick={() => {
              setQuery("");
              setTypeFilter("all");
            }}>
              重置
            </button>
            <button className="primary-action" type="button">
              查询
            </button>
          </div>
        </div>
      </div>
      <div className="table-summary">
        <span>合作客户 {customers.length} 个</span>
        <span>当前显示 {customerRows.length} 个</span>
      </div>
      <div className="event-table-wrap">
        {pagedCustomerRows.length === 0 ? (
          <EmptyState text="暂无客户" />
        ) : (
          <table className="event-table">
            <thead>
              <tr>
                <th>客户名称</th>
                <th>类型</th>
                <th>状态</th>
                <th>地址 / 项目</th>
                <th>说明</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {pagedCustomerRows.map((customer) => (
                <tr key={`${customer.type}-${customer.id}`}>
                  <td><strong>{customer.name}</strong></td>
                  <td>{customer.type}</td>
                  <td>
                    <span className={`status-pill ${customer.type === "合作客户" ? "green" : "amber"}`}>
                      {statusLabel(customer.status)}
                    </span>
                  </td>
                  <td>{customer.address}</td>
                  <td>{customer.note}</td>
                  <td>
                    <div className="table-actions align-right">
                      {customer.type === "合作客户" ? (
                        <>
                          <button type="button" onClick={() => openCustomerDetail(customer.raw as Customer)}>
                            <Eye size={14} />
                            查看
                          </button>
                          <button type="button" onClick={() => {
                            const raw = customer.raw as Customer;
                            setEditingCustomer(raw);
                            setCustomerForm(customerFormFromCustomer(raw));
                          }}>
                            <Edit3 size={14} />
                            编辑
                          </button>
                          <MoreActions>
                            <button type="button" onClick={() => {
                              const raw = customer.raw as Customer;
                              setReassigningCustomer(raw);
                              setCustomerForm(customerFormFromCustomer(raw));
                            }}>
                              重新分配
                            </button>
                          </MoreActions>
                        </>
                      ) : (
                        <button type="button" onClick={() => window.alert(`${customer.name}\n${customer.note || "暂无说明"}`)}>
                          <Eye size={14} />
                          查看
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Pagination page={page} total={customerRows.length} pageSize={pageSize} onPageChange={setPage} />
    </>
  );
}

function EmployeeManager({
  employees,
  roles,
  departments,
  saving,
  onSave,
}: {
  employees: Employee[];
  roles: Role[];
  departments: Department[];
  saving: string | null;
  onSave: (form: EmployeeFormState, employeeId?: string) => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<EmployeeFormState>(initialEmployeeForm);
  const pageSize = 8;
  const filtered = employees.filter((employee) => {
    const keyword = query.trim().toLowerCase();
    const matchesQuery = !keyword || [employee.username, employee.name, employee.phone, employee.email]
      .some((value) => value?.toLowerCase().includes(keyword));
    const matchesDepartment = departmentFilter === "all" || employee.department_id === departmentFilter;
    const matchesStatus = statusFilter === "all" || employee.status === statusFilter;
    return matchesQuery && matchesDepartment && matchesStatus;
  });
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  function openCreate() {
    setEditing(null);
    setForm(initialEmployeeForm);
    setModalOpen(true);
  }

  function openEdit(employee: Employee) {
    setEditing(employee);
    setForm({
      username: employee.username ?? "",
      password: "",
      name: employee.name,
      phone: employee.phone ?? "",
      email: employee.email ?? "",
      department_id: employee.department_id ?? "",
      role_ids: employee.role_ids ?? [],
      status: employee.status,
    });
    setModalOpen(true);
  }

  return (
    <>
      {modalOpen ? (
        <Modal title={editing ? "编辑员工" : "新增员工"} onClose={() => setModalOpen(false)}>
          <form className="modal-form" onSubmit={async (event) => {
            event.preventDefault();
            await onSave(form, editing?.id);
            setModalOpen(false);
          }}>
            <Field label="登录账号" required value={form.username} onChange={(username) => setForm({ ...form, username })} />
            <Field
              label={editing ? "重置密码（不修改请留空）" : "初始密码"}
              required={!editing}
              type="password"
              value={form.password}
              onChange={(password) => setForm({ ...form, password })}
            />
            <Field label="员工姓名" required value={form.name} onChange={(name) => setForm({ ...form, name })} />
            <Field label="手机号码" value={form.phone} onChange={(phone) => setForm({ ...form, phone })} />
            <Field label="邮箱" type="email" value={form.email} onChange={(email) => setForm({ ...form, email })} />
            <label className="field">
              <span>所属部门 <b>*</b></span>
              <select required value={form.department_id} onChange={(event) => setForm({ ...form, department_id: event.target.value })}>
                <option value="">请选择部门</option>
                {departments.filter((department) => department.status === "active").map((department) => (
                  <option key={department.id} value={department.id}>{department.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>账号状态 <b>*</b></span>
              <select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}>
                <option value="active">启用</option>
                <option value="disabled">停用</option>
              </select>
            </label>
            <fieldset className="permission-fieldset field-wide">
              <legend>分配角色 <b>*</b><small>支持多选</small></legend>
              <div className="permission-grid">
                {roles.filter((role) => role.status === "active").map((role) => (
                  <label key={role.id}>
                    <input
                      type="checkbox"
                      checked={form.role_ids.includes(role.id)}
                      onChange={(event) => setForm({
                        ...form,
                        role_ids: event.target.checked
                          ? [...form.role_ids, role.id]
                          : form.role_ids.filter((id) => id !== role.id),
                      })}
                    />
                    <span><strong>{role.name}</strong><small>{role.description || role.code}</small></span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="modal-actions">
              <button className="secondary-action" type="button" onClick={() => setModalOpen(false)}>取消</button>
              <button className="primary-action" type="submit" disabled={Boolean(saving) || form.role_ids.length === 0}>
                {saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />}
                保存
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      <div className="list-heading-actions settings-list-heading">
        <button className="primary-action" type="button" onClick={openCreate}><Plus size={16} />新增员工</button>
        <span>用于开通系统账号并分配部门及角色</span>
      </div>
      <div className="list-filter-panel">
        <div className="event-toolbar-actions">
          <label className="field compact-field"><span>查询</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="账号 / 姓名 / 手机 / 邮箱" /></label>
          <label className="field compact-field"><span>部门</span><select value={departmentFilter} onChange={(event) => setDepartmentFilter(event.target.value)}><option value="all">全部部门</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
          <label className="field compact-field"><span>状态</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">全部状态</option><option value="active">启用</option><option value="disabled">停用</option></select></label>
          <div className="filter-buttons"><button className="secondary-action" type="button" onClick={() => { setQuery(""); setDepartmentFilter("all"); setStatusFilter("all"); setPage(1); }}>重置</button><button className="primary-action" type="button" onClick={() => setPage(1)}>查询</button></div>
        </div>
      </div>
      <div className="table-summary"><span>共 {filtered.length} 名员工</span><span>一个员工可拥有多个角色</span></div>
      <div className="event-table-wrap">
        {pagedRows.length === 0 ? <EmptyState text="暂无员工" /> : (
          <table className="event-table settings-table"><thead><tr><th>员工</th><th>联系方式</th><th>部门</th><th>角色</th><th>状态</th><th>操作</th></tr></thead><tbody>
            {pagedRows.map((employee) => <tr key={employee.id}>
              <td><strong>{employee.name}</strong><span>{employee.username}</span></td>
              <td>{employee.phone || "未填写"}<span>{employee.email || "未填写"}</span></td>
              <td>{employee.department?.name || "未分配"}</td>
              <td><div className="role-tags">{employee.roles.map((role) => <span key={role.id}>{role.name}</span>)}</div></td>
              <td><span className={`status-pill ${employee.status === "active" ? "green" : "red"}`}>{employee.status === "active" ? "启用" : "停用"}</span></td>
              <td><div className="table-actions align-right">{employee.role === "admin" ? <span className="built-in-label"><ShieldCheck size={14} />内置管理员</span> : <button type="button" onClick={() => openEdit(employee)}><Edit3 size={14} />编辑</button>}</div></td>
            </tr>)}
          </tbody></table>
        )}
      </div>
      <Pagination page={page} total={filtered.length} pageSize={pageSize} onPageChange={setPage} />
    </>
  );
}

function RoleManager({ roles, saving, onSave }: { roles: Role[]; saving: string | null; onSave: (form: RoleFormState, roleId?: string) => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Role | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<RoleFormState>(initialRoleForm);
  const pageSize = 8;
  const filtered = roles.filter((role) => !query.trim() || `${role.name}${role.code}${role.description || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  function openRole(role?: Role) {
    setEditing(role ?? null);
    setForm(role ? { name: role.name, code: role.code, description: role.description ?? "", menu_permissions: role.menu_permissions, status: role.status } : initialRoleForm);
    setModalOpen(true);
  }

  return <>
    {modalOpen ? <Modal title={editing ? "编辑角色" : "新增角色"} onClose={() => setModalOpen(false)}>
      <form className="modal-form" onSubmit={async (event) => { event.preventDefault(); await onSave(form, editing?.id); setModalOpen(false); }}>
        <Field label="角色名称" required value={form.name} onChange={(name) => setForm({ ...form, name })} />
        <Field label="角色编码" required value={form.code} onChange={(code) => setForm({ ...form, code })} />
        <TextAreaField label="角色说明" value={form.description} onChange={(description) => setForm({ ...form, description })} />
        <label className="field"><span>角色状态 <b>*</b></span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="active">启用</option><option value="disabled">停用</option></select></label>
        <fieldset className="permission-fieldset field-wide"><legend>菜单权限 <b>*</b><small>勾选后该角色才能访问对应菜单和 API</small></legend><div className="permission-grid menu-permission-grid">
          {systemPermissionOptions.map((permission) => <label key={permission.value}><input type="checkbox" checked={form.menu_permissions.includes(permission.value)} onChange={(event) => setForm({ ...form, menu_permissions: event.target.checked ? [...form.menu_permissions, permission.value] : form.menu_permissions.filter((value) => value !== permission.value) })} /><span><strong>{permission.label}</strong></span></label>)}
        </div></fieldset>
        <div className="modal-actions"><button className="secondary-action" type="button" onClick={() => setModalOpen(false)}>取消</button><button className="primary-action" type="submit" disabled={Boolean(saving) || form.menu_permissions.length === 0}>{saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />}保存</button></div>
      </form>
    </Modal> : null}
    <div className="list-heading-actions settings-list-heading"><button className="primary-action" type="button" onClick={() => openRole()}><Plus size={16} />新增角色</button><span>角色决定员工可访问的系统菜单</span></div>
    <div className="list-filter-panel"><div className="event-toolbar-actions"><label className="field compact-field"><span>查询</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="角色名称 / 编码" /></label><div className="filter-buttons"><button className="secondary-action" type="button" onClick={() => { setQuery(""); setPage(1); }}>重置</button><button className="primary-action" type="button" onClick={() => setPage(1)}>查询</button></div></div></div>
    <div className="table-summary"><span>共 {filtered.length} 个角色</span><span>权限合并后作用于员工账号</span></div>
    <div className="event-table-wrap">{pagedRows.length === 0 ? <EmptyState text="暂无角色" /> : <table className="event-table settings-table"><thead><tr><th>角色名称</th><th>角色编码</th><th>说明</th><th>菜单权限</th><th>状态</th><th>操作</th></tr></thead><tbody>{pagedRows.map((role) => <tr key={role.id}><td><strong>{role.name}</strong></td><td>{role.code}</td><td>{role.description || "未填写"}</td><td><div className="permission-summary">{role.menu_permissions.slice(0, 3).map((permission) => <span key={permission}>{systemPermissionOptions.find((item) => item.value === permission)?.label || permission}</span>)}{role.menu_permissions.length > 3 ? <small>+{role.menu_permissions.length - 3}</small> : null}</div></td><td><span className={`status-pill ${role.status === "active" ? "green" : "red"}`}>{role.status === "active" ? "启用" : "停用"}</span></td><td><div className="table-actions align-right">{role.code === "admin" ? <span className="built-in-label"><ShieldCheck size={14} />最高权限</span> : <button type="button" onClick={() => openRole(role)}><Edit3 size={14} />编辑</button>}</div></td></tr>)}</tbody></table>}</div>
    <Pagination page={page} total={filtered.length} pageSize={pageSize} onPageChange={setPage} />
  </>;
}

function DepartmentManager({ departments, saving, onSave }: { departments: Department[]; saving: string | null; onSave: (form: DepartmentFormState, departmentId?: string) => Promise<void> }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Department | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<DepartmentFormState>(initialDepartmentForm);
  const pageSize = 8;
  const filtered = departments.filter((department) => !query.trim() || `${department.name}${department.manager_name || ""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pagedRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  function openDepartment(department?: Department) { setEditing(department ?? null); setForm(department ? { name: department.name, manager_name: department.manager_name ?? "", parent_id: department.parent_id ?? "", status: department.status } : initialDepartmentForm); setModalOpen(true); }
  function parentName(parentId?: string | null) { return departments.find((department) => department.id === parentId)?.name || "一级部门"; }

  return <>
    {modalOpen ? <Modal title={editing ? "编辑部门" : "新增部门"} onClose={() => setModalOpen(false)}><form className="modal-form" onSubmit={async (event) => { event.preventDefault(); await onSave(form, editing?.id); setModalOpen(false); }}>
      <Field label="部门名称" required value={form.name} onChange={(name) => setForm({ ...form, name })} />
      <Field label="部门负责人" value={form.manager_name} onChange={(manager_name) => setForm({ ...form, manager_name })} />
      <label className="field"><span>上级部门</span><select value={form.parent_id} onChange={(event) => setForm({ ...form, parent_id: event.target.value })}><option value="">无（一级部门）</option>{departments.filter((department) => department.id !== editing?.id).map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
      <label className="field"><span>部门状态 <b>*</b></span><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option value="active">启用</option><option value="disabled">停用</option></select></label>
      <div className="modal-actions"><button className="secondary-action" type="button" onClick={() => setModalOpen(false)}>取消</button><button className="primary-action" type="submit" disabled={Boolean(saving)}>{saving ? <Loader2 className="spin" size={16} /> : <Check size={16} />}保存</button></div>
    </form></Modal> : null}
    <div className="list-heading-actions settings-list-heading"><button className="primary-action" type="button" onClick={() => openDepartment()}><Plus size={16} />新增部门</button><span>用于维护员工归属和组织层级</span></div>
    <div className="list-filter-panel"><div className="event-toolbar-actions"><label className="field compact-field"><span>查询</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="部门名称 / 负责人" /></label><div className="filter-buttons"><button className="secondary-action" type="button" onClick={() => { setQuery(""); setPage(1); }}>重置</button><button className="primary-action" type="button" onClick={() => setPage(1)}>查询</button></div></div></div>
    <div className="table-summary"><span>共 {filtered.length} 个部门</span><span>支持维护上下级组织关系</span></div>
    <div className="event-table-wrap">{pagedRows.length === 0 ? <EmptyState text="暂无部门" /> : <table className="event-table settings-table"><thead><tr><th>部门名称</th><th>上级部门</th><th>负责人</th><th>状态</th><th>操作</th></tr></thead><tbody>{pagedRows.map((department) => <tr key={department.id}><td><strong>{department.name}</strong></td><td>{parentName(department.parent_id)}</td><td>{department.manager_name || "未设置"}</td><td><span className={`status-pill ${department.status === "active" ? "green" : "red"}`}>{department.status === "active" ? "启用" : "停用"}</span></td><td><div className="table-actions align-right"><button type="button" onClick={() => openDepartment(department)}><Edit3 size={14} />编辑</button></div></td></tr>)}</tbody></table>}</div>
    <Pagination page={page} total={filtered.length} pageSize={pageSize} onPageChange={setPage} />
  </>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="empty-state">{text}</div>;
}
