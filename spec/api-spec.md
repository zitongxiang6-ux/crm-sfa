# AI 原生智能家居 CRM - API 与 AI Tool 规格 v0.1

| 字段 | 内容 |
| --- | --- |
| 版本 | v0.1 |
| 状态 | 草案 |
| 输入来源 | `ontology.md`、`functional-spec.md`、`plan.md` |
| 最近更新 | 2026-06-04 |

## 1. API 设计原则

- 所有业务 API 必须校验 `tenant_id`、功能权限、数据权限。
- 所有高风险写入必须生成审计日志。
- AI Tool 不直接访问数据库，只能调用业务 API。
- API 返回结构应适合前端展示和 AI Tool 读取。
- 写入类接口必须支持幂等或重复提交保护。

## 2. 通用约定

### 2.1 URL

MVP API 前缀：

```text
/api/v1
```

### 2.2 通用响应

```json
{
  "data": {},
  "meta": {
    "request_id": "req_xxx"
  }
}
```

### 2.3 错误响应

```json
{
  "error": {
    "code": "permission_denied",
    "message": "无权执行该操作",
    "details": {}
  },
  "meta": {
    "request_id": "req_xxx"
  }
}
```

## 3. 核心业务 API

### 3.1 展会与扫码线索

| Method | Path | 说明 |
| --- | --- | --- |
| POST | `/exhibition-events` | 创建展会活动 |
| GET | `/exhibition-events` | 展会列表 |
| POST | `/public/exhibition-events/{event_id}/scan-leads` | 外部扫码提交线索 |
| GET | `/exhibition-events/{event_id}/leads` | 查看展会线索 |

扫码线索提交：

```json
{
  "name": "张三",
  "phone": "13800000000",
  "company_name": "某智能工程有限公司",
  "company_address": "浙江省杭州市西湖区...",
  "has_project": true,
  "project_address": "杭州市某酒店项目",
  "budget_amount": 800000
}
```

### 3.2 区域分配

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/sales-regions` | 销售区域列表 |
| POST | `/sales-regions` | 创建区域 |
| PUT | `/sales-regions/{id}` | 更新区域 |
| POST | `/leads/{id}/assign-by-region` | 按区域规则分配 |
| POST | `/leads/{id}/reassign` | 手动调整负责人 |
| GET | `/assignment-logs` | 分配日志 |

### 3.3 线索

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/leads` | 线索列表 |
| GET | `/leads/{id}` | 线索详情 |
| PATCH | `/leads/{id}` | 更新线索字段 |
| POST | `/leads/{id}/follow-ups` | 创建跟进 |
| POST | `/leads/{id}/confirm-status` | 确认线索状态 |
| POST | `/leads/{id}/reminders` | 创建提醒 |

### 3.4 项目报备

| Method | Path | 说明 |
| --- | --- | --- |
| POST | `/leads/{id}/project-registrations` | 从线索发起项目报备 |
| GET | `/project-registrations` | 报备列表 |
| GET | `/project-registrations/{id}` | 报备详情 |
| POST | `/project-registrations/{id}/submit` | 提交审核 |
| POST | `/project-registrations/{id}/check-duplicates` | 查重 |
| POST | `/project-registrations/{id}/review` | 销售管理部审核 |
| POST | `/project-registrations/{id}/convert-to-potential-customer` | 转潜在客户 |
| POST | `/project-registrations/{id}/convert-to-opportunity` | 转商机 |

审核请求：

```json
{
  "decision": "needs_more_info",
  "comment": "请补充承办方名称",
  "conflict_registration_id": null
}
```

审核 `decision`：

- needs_more_info
- approved
- rejected

### 3.5 潜在客户

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/potential-customers` | 潜在客户列表 |
| GET | `/potential-customers/{id}` | 潜在客户详情 |
| POST | `/potential-customers/{id}/follow-ups` | 记录跟进 |
| POST | `/potential-customers/{id}/reminders` | 创建提醒 |
| POST | `/potential-customers/{id}/restart-registration` | 再次发起报备 |

### 3.6 商机

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/opportunities` | 商机列表 |
| GET | `/opportunities/{id}` | 商机详情 |
| PATCH | `/opportunities/{id}` | 更新商机 |
| POST | `/opportunities/{id}/follow-ups` | 记录跟进 |
| POST | `/opportunities/{id}/change-stage` | 更新阶段 |
| POST | `/opportunities/{id}/convert-to-customer` | 转合作客户 |

### 3.7 合作客户

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/customers` | 合作客户列表 |
| GET | `/customers/{id}` | 合作客户详情 |

### 3.8 看板

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/dashboards/mvp-summary` | MVP 管理看板 |

## 4. AI Tool 规格

### 4.1 search_records

用途：查询线索、报备、潜客、商机、客户。

输入：

```json
{
  "query": "杭州酒店项目",
  "record_types": ["lead", "opportunity"],
  "filters": {
    "region_id": "reg_001"
  }
}
```

权限：可直接执行。

### 4.2 summarize_record

用途：总结单个对象当前状态和历史。

输入：

```json
{
  "record_type": "lead",
  "record_id": "lead_001"
}
```

权限：可直接执行。

### 4.3 extract_lead_fields

用途：从扫码表单、跟进文本、聊天记录中提取字段。

输入：

```json
{
  "lead_id": "lead_001",
  "source_text": "客户说杭州有酒店项目，预算80万..."
}
```

输出必须包含：

- 提取字段
- 置信度
- 缺失字段
- 是否建议发起报备

权限：生成草稿，写入前需人确认。

### 4.4 suggest_lead_status

用途：给出线索状态建议。

输入：

```json
{
  "lead_id": "lead_001"
}
```

输出：

```json
{
  "suggested_status": "project_identified",
  "confidence": 0.82,
  "reasons": ["有项目地址", "有预算金额", "客户确认正在推进"],
  "next_action": "建议补充承办方名称并发起项目报备"
}
```

权限：建议，状态变更需人确认。

### 4.5 create_follow_up_from_note

用途：从自然语言生成跟进记录草稿。

权限：草稿，提交需人确认。

### 4.6 check_project_registration_duplicates

用途：辅助项目报备查重。

输入：

```json
{
  "project_name": "某酒店智能化项目",
  "project_address": "杭州市...",
  "contractor_name": "某承办方",
  "region_id": "reg_001"
}
```

输出：

```json
{
  "possible_duplicates": [
    {
      "registration_id": "pr_001",
      "similarity": 0.91,
      "matched_fields": ["project_name", "project_address"]
    }
  ],
  "recommendation": "疑似重复，建议销售管理部人工确认"
}
```

权限：AI 可分析，不能自动驳回。

### 4.7 analyze_tender_material

用途：解析业务经理提供的公建类招投标链接或材料。

MVP 范围：

- 不自动全网检索。
- 仅解析用户粘贴的链接、文本或上传材料。
- 输出项目名称、项目地址、承办方、预算、时间、可信度。

权限：分析建议，不能自动写入关键字段。

## 5. 审计 API

| Method | Path | 说明 |
| --- | --- | --- |
| GET | `/audit-logs` | 查询审计日志 |

关键 Action 必须记录审计：

- assign_lead_by_region
- reassign_lead
- confirm_lead_status
- submit_project_registration
- review_project_registration
- convert_rejected_registration_to_potential_customer
- convert_lead_to_opportunity
- convert_opportunity_to_customer
- ai_tool_call

