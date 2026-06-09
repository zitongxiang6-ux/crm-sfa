# AI 原生智能家居 CRM - 数据模型草案 v0.1

| 字段 | 内容 |
| --- | --- |
| 版本 | v0.1 |
| 状态 | 草案 |
| 输入来源 | `ontology.md`、`functional-spec.md`、`api-spec.md` |
| 最近更新 | 2026-06-04 |

## 1. 建模约定

- 所有业务表包含 `id`、`tenant_id`、`created_at`、`updated_at`。
- 主键使用 UUID 或 ULID。
- 软删除使用 `deleted_at`，MVP 可暂不开放删除操作。
- 枚举优先数据库字符串 + 应用层校验，便于租户配置扩展。
- 可变字段可使用 JSONB，但核心查询字段必须独立列。

## 2. 核心表

### 2.1 tenants

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| name | text | 租户名称 |
| plan | text | 套餐 |
| status | text | active、disabled |
| ai_policy | jsonb | AI 策略 |

### 2.2 org_nodes

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| parent_id | uuid | 上级节点 |
| name | text | 节点名称 |
| type | text | 区域、门店、部门、团队等 |

### 2.3 users

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| org_node_id | uuid | 组织节点 |
| name | text | 姓名 |
| phone | text | 手机 |
| email | text | 邮箱 |
| status | text | active、disabled |

### 2.4 roles / permissions / user_roles

MVP 使用 RBAC。

| 表 | 说明 |
| --- | --- |
| roles | 角色 |
| permissions | 功能权限点 |
| user_roles | 用户角色关系 |
| role_permissions | 角色权限关系 |

### 2.5 sales_regions

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| parent_id | uuid | 上级区域 |
| org_node_id | uuid | 关联组织节点 |
| name | text | 区域名称 |
| matching_rule | jsonb | 匹配规则 |
| assignment_strategy | text | round_robin、manual |
| status | text | active、disabled |

### 2.6 sales_region_managers

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| region_id | uuid | 区域 |
| user_id | uuid | 业务经理 |
| order_index | int | 轮询顺序 |
| active | bool | 是否启用 |

### 2.7 exhibition_events

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| name | text | 展会名称 |
| city | text | 城市 |
| venue | text | 场馆 |
| start_date | date | 开始日期 |
| end_date | date | 结束日期 |
| qr_code_id | text | 二维码 |
| default_region_id | uuid | 默认区域 |

### 2.8 leads

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| source | text | exhibition_qr 等 |
| exhibition_event_id | uuid | 来源展会 |
| qr_scan_id | text | 扫码记录 |
| region_id | uuid | 销售区域 |
| owner_id | uuid | 负责人 |
| assigned_manager_id | uuid | 业务经理 |
| assigned_at | timestamptz | 分配时间 |
| assignment_reason | text | 分配理由 |
| contact_name | text | 姓名 |
| contact_phone | text | 联系电话 |
| company_name | text | 公司名称 |
| company_address | text | 公司地址 |
| has_project | bool | 是否有项目 |
| project_name | text | 项目名称 |
| project_address | text | 项目地址 |
| project_type | text | 项目类型 |
| official_tender_url | text | 招投标链接 |
| official_tender_verified | bool | 是否核验 |
| budget_amount | numeric | 预算金额 |
| budget_range | text | 预算区间 |
| demand_categories | text[] | 需求品类 |
| ai_status | text | AI 状态 |
| manual_status | text | 人工状态 |
| quality_score | numeric | 质量分 |
| next_follow_up_at | timestamptz | 下次跟进 |

建议索引：

- `(tenant_id, owner_id, manual_status)`
- `(tenant_id, region_id)`
- `(tenant_id, contact_phone)`
- `(tenant_id, exhibition_event_id)`

### 2.9 follow_ups

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| target_type | text | lead、registration、potential_customer、opportunity、customer |
| target_id | uuid | 目标对象 |
| owner_id | uuid | 跟进人 |
| channel | text | 电话、微信、会议等 |
| summary | text | 摘要 |
| original_content | text | 原始内容 |
| ai_extracted_fields | jsonb | AI 提取 |
| key_events | text[] | 关键事件 |
| next_action | text | 下一步 |
| next_follow_up_at | timestamptz | 下次跟进 |

### 2.10 project_registrations

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| lead_id | uuid | 来源线索 |
| opportunity_id | uuid | 商机 |
| region_id | uuid | 区域 |
| project_name | text | 项目名称 |
| project_address | text | 项目地址 |
| contractor_name | text | 承办方名称 |
| project_type | text | 项目类型 |
| owner_id | uuid | 业务经理 |
| reviewer_id | uuid | 审核人 |
| status | text | draft、submitted、needs_more_info、approved、rejected、cancelled |
| budget_amount | numeric | 预算金额 |
| official_tender_url | text | 招投标链接 |
| official_tender_verified | bool | 是否核验 |
| solution_scope | text | 方案范围 |
| duplicate_check_result | jsonb | 查重结果 |
| conflict_registration_id | uuid | 冲突报备 |
| project_fingerprint | text | 项目指纹 |
| reject_reason | text | 驳回原因 |
| reject_reason_type | text | duplicate_project、missing_info、invalid_project、other |
| submitted_at | timestamptz | 提交时间 |
| reviewed_at | timestamptz | 审核时间 |

建议唯一/约束策略：

- 对 `tenant_id + region_id + project_fingerprint` 建唯一约束时需谨慎，因为相似项目需要人工判断。MVP 建议先建普通索引 + 审核流程拦截。

建议索引：

- `(tenant_id, region_id, status)`
- `(tenant_id, project_fingerprint)`
- `(tenant_id, owner_id, status)`

### 2.11 potential_customers

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| source_lead_id | uuid | 来源线索 |
| source_registration_id | uuid | 来源报备 |
| owner_id | uuid | 原业务经理 |
| region_id | uuid | 区域 |
| name | text | 名称 |
| contact_name | text | 联系人 |
| contact_phone | text | 联系电话 |
| project_name | text | 项目名称 |
| project_address | text | 项目地址 |
| reason | text | 转入原因 |
| next_follow_up_at | timestamptz | 下次跟进 |
| status | text | nurturing、re_registering、converted、invalid |

### 2.12 opportunities

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| lead_id | uuid | 来源线索 |
| registration_id | uuid | 项目报备 |
| customer_id | uuid | 客户 |
| owner_id | uuid | 负责人 |
| name | text | 商机名称 |
| stage | text | 阶段 |
| estimated_amount | numeric | 预计金额 |
| probability | numeric | 概率 |
| expected_close_date | date | 预计成交 |
| solution_summary | text | 方案摘要 |
| solution_confirmed | bool | 方案明确 |
| quote_status | text | 报价状态 |
| contract_ready | bool | 准备签合同 |
| lost_reason | text | 流失原因 |

### 2.13 customers

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| owner_id | uuid | 负责人 |
| name | text | 客户名称 |
| customer_type | text | C端业主、B端项目、渠道等 |
| primary_contact_id | uuid | 主联系人 |
| city | text | 城市 |
| company_address | text | 公司地址 |
| cooperation_status | text | 合作状态 |
| created_from_lead_id | uuid | 来源线索 |
| created_from_registration_id | uuid | 来源报备 |
| created_from_opportunity_id | uuid | 来源商机 |

### 2.14 reminders

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| owner_id | uuid | 负责人 |
| target_type | text | 对象类型 |
| target_id | uuid | 对象 ID |
| title | text | 标题 |
| due_at | timestamptz | 到期时间 |
| source | text | user、ai、rule |
| status | text | pending、done、cancelled |

### 2.15 ai_conversations / ai_tool_calls

| 表 | 说明 |
| --- | --- |
| ai_conversations | Copilot 会话 |
| ai_messages | 会话消息 |
| ai_tool_calls | Tool 调用记录、输入、输出、耗时、结果 |

### 2.16 audit_logs

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | uuid | 主键 |
| tenant_id | uuid | 租户 |
| actor_type | text | user、ai、system |
| actor_id | uuid | 操作者 |
| action | text | 操作 |
| target_type | text | 对象类型 |
| target_id | uuid | 对象 ID |
| before_data | jsonb | 变更前 |
| after_data | jsonb | 变更后 |
| reason | text | 原因 |
| created_at | timestamptz | 时间 |

## 3. 项目指纹规则

MVP 同一项目重复判断使用：

- 项目名称
- 项目地址
- 承办方名称

建议生成规范化指纹：

```text
normalize(project_name) + "|" + normalize(project_address) + "|" + normalize(contractor_name)
```

AI 可辅助相似度判断，但最终由销售管理部审核。

## 4. 待确认数据项

1. 跟进 SLA 字段是否需要租户级配置表。
2. 报备有效期是否需要独立字段 `expires_at`。
3. 展会欢迎语是否需要消息发送记录表。

