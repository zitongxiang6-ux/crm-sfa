# AI 原生智能家居 CRM - Ontology v0.1

| 字段 | 内容 |
| --- | --- |
| 版本 | v0.1 |
| 状态 | 草案 |
| 输入来源 | `spec/business-context.md` |
| 最近更新 | 2026-06-04 |

## 1. 建模目标

本 Ontology 用于描述智能家居 AI CRM 的核心业务对象、关系、Action 和状态流转，让人和 AI 能基于同一套业务语义操作系统。

MVP 聚焦闭环：

```mermaid
flowchart LR
  Exhibition[展会扫码] --> Lead[线索]
  Lead --> Assignment[按地区分配业务经理]
  Assignment --> FollowUp[跟进]
  FollowUp --> Registration[项目报备]
  Registration -- 通过 --> Opportunity[商机]
  Registration -- 不通过 --> PotentialCustomer[潜在客户]
  Opportunity --> Customer[合作客户]
```

## 2. 建模原则

1. 线索、跟进、商机、客户是不同对象，不用一个“大客户状态”覆盖所有业务含义。
2. 状态和关键事件分离。例如“已沟通”“高意向”是状态判断，“已上门量房”“已出方案”“已报价”是关键事件。
3. Action 是一等公民。AI 能做什么、什么时候能做、执行后产生什么效果，必须显式声明。
4. 高风险写入必须人在回路。AI 可以建议和预填，但关键状态变更必须由人确认。
5. 所有对象必须带租户维度，支持公有云多租户交付。
6. 项目报备以区域为审核边界，同一区域内同一项目不可重复报备。

## 3. 核心对象

### 3.1 Tenant（租户）

客户组织，是 SaaS 多租户隔离的基本单位。

| 属性 | 说明 |
| --- | --- |
| id | 租户 ID |
| name | 租户名称 |
| plan | 套餐 / 版本 |
| status | 启用、停用 |
| ai_policy | 租户级 AI 执行策略 |

### 3.2 OrgNode（组织节点）

递归组织树，用于表达门店、城市、区域、团队等层级。

| 属性 | 说明 |
| --- | --- |
| id | 组织节点 ID |
| tenant_id | 所属租户 |
| parent_id | 上级节点 |
| name | 节点名称 |
| type | 门店、城市、区域、部门、团队等 |

### 3.3 User（用户）

系统使用者，包括销售、主管、运营、管理员等。

| 属性 | 说明 |
| --- | --- |
| id | 用户 ID |
| tenant_id | 所属租户 |
| org_node_id | 所属组织节点 |
| name | 姓名 |
| role_ids | 角色集合 |
| status | 启用、停用 |

### 3.4 SalesRegion（销售区域）

销售区域用于线索分配和项目报备冲突判断。

| 属性 | 说明 |
| --- | --- |
| id | 区域 ID |
| tenant_id | 所属租户 |
| name | 区域名称 |
| parent_id | 上级区域，可为空 |
| org_node_id | 对应组织节点，可为空 |
| manager_user_ids | 区域内业务经理 |
| matching_rule | 区域匹配规则，MVP 已确认按客户所在地分配，以公司地址为主要依据 |
| status | 启用、停用 |

已确认：

- 一个地区内有多个业务经理时，默认轮询分配，销售管理部可手动调整。

### 3.5 ExhibitionEvent（展会活动）

线下展会是 MVP 已确认的线索来源。客户扫描二维码了解公司产品后，生成线索。

| 属性 | 说明 |
| --- | --- |
| id | 展会活动 ID |
| tenant_id | 所属租户 |
| name | 展会名称 |
| city | 城市 |
| venue | 场馆 |
| start_date | 开始日期 |
| end_date | 结束日期 |
| qr_code_id | 二维码 ID |
| default_region_id | 默认区域，可为空 |

### 3.6 Lead（线索）

有智能家居项目需求的潜在线索，是 MVP 链路起点。

| 属性 | 说明 |
| --- | --- |
| id | 线索 ID |
| tenant_id | 所属租户 |
| source | 来源，MVP 首要来源为线下展会扫码 |
| exhibition_event_id | 来源展会 |
| qr_scan_id | 扫码记录 ID |
| region_id | 匹配到的销售区域 |
| owner_id | 当前负责人，可为空 |
| assigned_manager_id | 被分配的业务经理 |
| assigned_at | 分配时间 |
| assignment_reason | 分配依据，如项目所在地、客户所在地、展会默认区域 |
| pool | 公海、私海 |
| contact_name | 姓名 |
| contact_phone | 联系电话 |
| company_name | 公司名称 |
| company_address | 公司地址，用于判断客户所在地和地区分配 |
| has_project | 是否有项目 |
| city | 城市 |
| community | 小区 / 项目地点 |
| project_name | 项目名称 |
| project_address | 项目地址 |
| project_type | 项目类型：家装、公建、酒店、办公、地产配套等 |
| official_tender_url | 官方招投标信息链接，主要用于公建类项目 |
| official_tender_verified | 官方招投标信息是否已核验 |
| house_type | 房屋类型，待确认枚举 |
| area_size | 面积 |
| budget_amount | 预算金额 |
| budget_range | 预算范围，可由预算金额归类生成 |
| renovation_stage | 装修阶段 |
| demand_categories | 需求品类，如全屋智能、照明、安防、影音、窗帘等 |
| expected_install_time | 预计安装时间 |
| ai_status | AI 判断状态 |
| manual_status | 人工确认状态 |
| quality_score | 线索质量分 |
| next_follow_up_at | 下次跟进时间 |
| created_at | 创建时间 |
| updated_at | 更新时间 |

待确认：

- 智能家居行业的标准需求品类枚举。
- 房屋类型、装修阶段、预算区间的枚举。
- AI 状态和人工状态是否分开展示。

### 3.7 ProjectRegistration（项目报备）

项目报备是智能家居行业销售链路中的关键确认节点。线索要转为商机，必须存在明确可落地项目，并且已向公司完成报备。

项目报备由业务经理发起，由销售管理部审核。审核重点是该区域内是否已有其他人报备过同一项目。项目存在竞争机制，同一区域内不可重复报备。

| 属性 | 说明 |
| --- | --- |
| id | 项目报备 ID |
| tenant_id | 所属租户 |
| lead_id | 来源线索 |
| opportunity_id | 关联商机，可为空 |
| region_id | 所属销售区域 |
| project_name | 项目名称 |
| project_address | 项目地址 |
| contractor_name | 承办方名称 |
| project_type | 项目类型 |
| owner_id | 报备发起人，即业务经理 |
| review_department_id | 审核部门，默认销售管理部 |
| reviewer_id | 审核人 |
| status | draft、submitted、needs_more_info、approved、rejected、cancelled |
| budget_range | 预算范围 |
| official_tender_url | 官方招投标信息链接 |
| official_tender_verified | 招投标信息是否已核验 |
| solution_scope | 拟涉及的智能家居方案范围 |
| duplicate_check_result | 重复项目检查结果 |
| conflict_registration_id | 冲突报备 ID，可为空 |
| project_fingerprint | 项目去重指纹，由项目名称、项目地址、承办方名称生成 |
| reject_reason | 驳回原因 |
| reject_reason_type | duplicate_project、missing_info、invalid_project、other |
| submitted_at | 提交时间 |
| reviewed_at | 审核时间 |

业务约束：

- 同一租户、同一区域内，处于 submitted、needs_more_info 或 approved 的同一项目不可重复报备。
- 是否为同一项目的判断依据已确认：项目名称、项目地址、承办方名称。
- 资料不完整时进入 needs_more_info 状态，由业务经理补充后再次提交。
- 报备不通过时，线索可转为潜在客户继续培育。

### 3.8 FollowUp（跟进记录）

销售围绕线索、商机或客户进行的沟通与动作记录。

| 属性 | 说明 |
| --- | --- |
| id | 跟进 ID |
| tenant_id | 所属租户 |
| target_type | Lead、ProjectRegistration、Opportunity、PotentialCustomer、Customer |
| target_id | 关联对象 ID |
| owner_id | 跟进人 |
| channel | 电话、微信、到店、上门、会议、邮件等 |
| summary | 跟进摘要 |
| original_content | 原始输入，如手记、聊天记录、通话转写 |
| ai_extracted_fields | AI 提取字段 |
| key_events | 关键事件集合 |
| next_action | 建议下一步 |
| next_follow_up_at | 下次跟进时间 |
| created_at | 创建时间 |

### 3.9 Opportunity（商机）

明确形成合作可能性的智能家居项目机会。

| 属性 | 说明 |
| --- | --- |
| id | 商机 ID |
| tenant_id | 所属租户 |
| lead_id | 来源线索 |
| registration_id | 项目报备 |
| customer_id | 关联客户，可在转客户后填充 |
| owner_id | 负责人 |
| name | 商机名称 |
| stage | 阶段：待确认 |
| estimated_amount | 预计金额 |
| probability | 成交概率 |
| expected_close_date | 预计成交日期 |
| solution_summary | 方案摘要 |
| solution_confirmed | 智能家居方案是否明确 |
| quote_status | 报价状态 |
| contract_ready | 是否准备开始签订合同 |
| lost_reason | 输单原因 |
| created_at | 创建时间 |
| updated_at | 更新时间 |

待确认：

- 商机创建标准已确认：线索有明确可落地项目，并且已向公司完成项目报备。
- 商机转合作客户标准已确认：项目报备通过，智能家居方案明确，准备开始签订合同。
- 智能家居商机阶段的最终枚举仍需确认。

### 3.10 PotentialCustomer（潜在客户）

项目报备不通过但仍有价值的联系人或项目关系，进入潜在客户沉淀池。

| 属性 | 说明 |
| --- | --- |
| id | 潜在客户 ID |
| tenant_id | 所属租户 |
| source_lead_id | 来源线索 |
| source_registration_id | 来源项目报备 |
| owner_id | 维护人，默认原业务经理 |
| region_id | 所属销售区域 |
| name | 潜在客户名称 |
| contact_name | 联系人 |
| contact_phone | 联系方式 |
| project_name | 项目名称 |
| reason | 转为潜在客户原因 |
| next_follow_up_at | 下次跟进时间 |
| status | 培育中、重新报备中、已转商机、无效 |
| created_at | 创建时间 |

已确认与待确认：

- 潜在客户仍由原业务经理维护。
- 潜在客户再次发起项目报备的条件：项目信息发生变化、原报备失效，或销售管理部允许重新报备。

### 3.11 Customer（合作客户）

已从线索/商机转化而来的合作客户。

| 属性 | 说明 |
| --- | --- |
| id | 客户 ID |
| tenant_id | 所属租户 |
| owner_id | 客户负责人 |
| name | 客户名称，可为个人、家庭、企业或项目 |
| primary_contact_id | 主联系人 |
| city | 城市 |
| community | 小区 / 项目地点 |
| customer_type | C 端业主、B 端项目、渠道客户等 |
| cooperation_status | 合作状态，待确认 |
| created_from_lead_id | 来源线索 |
| created_from_opportunity_id | 来源商机 |
| created_from_registration_id | 来源项目报备 |
| created_at | 创建时间 |

### 3.12 Contact（联系人）

客户、线索或商机相关联系人。

| 属性 | 说明 |
| --- | --- |
| id | 联系人 ID |
| tenant_id | 所属租户 |
| customer_id | 关联客户，可为空 |
| name | 姓名 |
| phone | 手机 |
| role | 决策人、使用人、家属、设计师、渠道方等 |
| wechat | 微信 |
| notes | 备注 |

### 3.13 Reminder（提醒 / 待办）

AI 或用户创建的下一步动作。

| 属性 | 说明 |
| --- | --- |
| id | 提醒 ID |
| tenant_id | 所属租户 |
| owner_id | 负责人 |
| target_type | Lead、Opportunity、Customer |
| target_id | 关联对象 ID |
| title | 标题 |
| due_at | 到期时间 |
| source | 用户创建、AI 创建、规则触发 |
| status | 待处理、已完成、已取消 |

## 4. 对象关系

```mermaid
erDiagram
  TENANT ||--o{ ORG_NODE : contains
  TENANT ||--o{ USER : owns
  TENANT ||--o{ SALES_REGION : owns
  TENANT ||--o{ EXHIBITION_EVENT : owns
  TENANT ||--o{ LEAD : owns
  TENANT ||--o{ CUSTOMER : owns
  ORG_NODE ||--o{ USER : includes
  SALES_REGION ||--o{ LEAD : routes
  SALES_REGION ||--o{ PROJECT_REGISTRATION : scopes
  EXHIBITION_EVENT ||--o{ LEAD : captures
  USER ||--o{ LEAD : owns
  USER ||--o{ OPPORTUNITY : owns
  LEAD ||--o{ FOLLOW_UP : has
  LEAD ||--o{ PROJECT_REGISTRATION : has
  PROJECT_REGISTRATION ||--o| OPPORTUNITY : enables
  PROJECT_REGISTRATION ||--o| POTENTIAL_CUSTOMER : rejects_to
  LEAD ||--o| OPPORTUNITY : converts_to
  OPPORTUNITY ||--o{ FOLLOW_UP : has
  OPPORTUNITY ||--o| CUSTOMER : converts_to
  PROJECT_REGISTRATION ||--o| CUSTOMER : supports
  CUSTOMER ||--o{ CONTACT : has
  CUSTOMER ||--o{ FOLLOW_UP : has
  LEAD ||--o{ REMINDER : has
  OPPORTUNITY ||--o{ REMINDER : has
  CUSTOMER ||--o{ REMINDER : has
```

## 5. 状态与关键事件

### 5.1 Lead 状态建议

AI 可建议状态，但状态变更策略需配置。

| 状态 | 含义 | 典型信号 |
| --- | --- | --- |
| new | 新线索 | 刚进入，未跟进 |
| assigned | 已分配 | 已根据地区分配给业务经理 |
| contacted | 已触达 | 已电话/微信/到店沟通 |
| interested | 有意向 | 明确表达智能家居需求 |
| project_identified | 已识别项目 | 有项目名称，项目具备可落地可能 |
| registration_submitted | 已完成项目报备 | 已向公司提交项目报备 |
| registration_rejected | 报备未通过 | 同区域已有他人报备或其他审核失败原因 |
| qualified | 已合格 | 有明确可落地项目，并完成公司项目报备 |
| potential_customer | 已转潜在客户 | 报备不通过但仍具备培育价值 |
| nurturing | 培育中 | 暂不具备转商机条件，但可继续跟进 |
| unqualified | 不合格 | 无需求、无效号码、非目标客户 |
| converted | 已转商机 | 已创建商机 |

### 5.2 ProjectRegistration 状态

| 状态 | 含义 |
| --- | --- |
| draft | 草稿 |
| submitted | 已提交销售管理部审核 |
| needs_more_info | 待补充资料 |
| approved | 报备通过，可创建商机 |
| rejected | 报备不通过，可转潜在客户 |
| cancelled | 已取消 |

### 5.3 Opportunity 阶段草案

| 阶段 | 含义 |
| --- | --- |
| registration_approved | 项目报备通过 |
| requirement_confirmed | 需求确认 |
| solution_design | 方案设计 |
| solution_confirmed | 智能家居方案明确 |
| quoted | 已报价 |
| negotiation | 谈判中 |
| contract_preparing | 准备签订合同 |
| cooperation_confirmed | 已确认合作 |
| lost | 已流失 |

### 5.4 智能家居关键事件草案

关键事件不等于状态，可多个并存。

| 事件 | 含义 |
| --- | --- |
| exhibition_qr_scanned | 展会扫码 |
| lead_assigned_by_region | 已按地区分配业务经理 |
| demand_collected | 已收集需求 |
| project_name_confirmed | 已确认项目名称 |
| budget_confirmed | 已确认预算 |
| official_tender_verified | 已核验官方招投标信息 |
| registration_submitted | 已提交项目报备 |
| registration_approved | 项目报备已通过 |
| registration_rejected_duplicate | 因同区域重复项目报备未通过 |
| converted_to_potential_customer | 已转为潜在客户 |
| site_measured | 已上门量房 / 勘测 |
| solution_proposed | 已出方案 |
| solution_confirmed | 智能家居方案已明确 |
| quote_sent | 已发送报价 |
| demo_completed | 已演示 |
| decision_maker_confirmed | 已确认决策人 |
| install_time_confirmed | 已确认安装时间 |
| contract_preparation_started | 已准备开始签订合同 |

## 6. 核心 Action 草案

### 6.1 capture_exhibition_qr_lead（展会扫码生成线索）

| 项 | 内容 |
| --- | --- |
| 主体 | 系统、展会二维码表单 |
| 前提 | 客户在线下展会扫码并提交基础信息 |
| 效果 | 创建 Lead，记录来源展会、二维码、地区信息，并触发区域分配 |
| 风险 | 低 |

### 6.2 assign_lead_by_region（按地区分配业务经理）

| 项 | 内容 |
| --- | --- |
| 主体 | 系统、销售运营、销售管理部 |
| 前提 | Lead 存在可识别地区，SalesRegion 存在匹配规则 |
| 效果 | 设置 `region_id`、`assigned_manager_id`、`owner_id`，线索状态变为 assigned |
| 风险 | 中 |

待确认：

- 当地区无法识别或同区域存在多个业务经理时，分配给谁。

### 6.3 extract_lead_fields（AI 提取线索字段）

| 项 | 内容 |
| --- | --- |
| 主体 | AI Copilot、销售 |
| 前提 | 存在线索原始文本、展会扫码表单内容、聊天记录或通话转写 |
| 效果 | 生成字段草稿，等待销售确认或自动填充低风险字段 |
| 风险 | 中 |

### 6.4 suggest_lead_status（AI 判断线索状态）

| 项 | 内容 |
| --- | --- |
| 主体 | AI Copilot、后台自动化 |
| 前提 | 存在线索信息、跟进记录、预算、项目名称、招投标信息或项目报备信息 |
| 效果 | 生成 `ai_status`、质量分、可信信号和判断理由 |
| 风险 | 中 |

### 6.5 confirm_lead_status（确认线索状态）

| 项 | 内容 |
| --- | --- |
| 主体 | 销售、销售主管 |
| 前提 | 存在 AI 状态建议或人工状态变更 |
| 效果 | 更新 `manual_status`，记录审计日志 |
| 风险 | 高 |

### 6.6 create_follow_up_from_note（从笔记创建跟进）

| 项 | 内容 |
| --- | --- |
| 主体 | 销售、AI Copilot |
| 前提 | 用户输入自然语言笔记、语音转写或聊天摘要 |
| 效果 | 预填跟进摘要、关键事件、下一步动作、下次跟进时间 |
| 风险 | 中 |

### 6.7 schedule_next_follow_up（创建下次跟进提醒）

| 项 | 内容 |
| --- | --- |
| 主体 | 销售、AI Copilot、规则引擎 |
| 前提 | 存在线索、商机或客户 |
| 效果 | 创建 Reminder，更新目标对象 `next_follow_up_at` |
| 风险 | 低 |

### 6.8 convert_lead_to_opportunity（线索转商机）

| 项 | 内容 |
| --- | --- |
| 主体 | 业务经理、销售主管 |
| 前提 | 线索有明确可落地项目，并且项目报备已通过或满足创建商机策略 |
| 效果 | 创建 Opportunity，关联 ProjectRegistration，线索状态变为 converted |
| 风险 | 高 |

### 6.9 convert_opportunity_to_customer（商机转合作客户）

| 项 | 内容 |
| --- | --- |
| 主体 | 业务经理、销售主管 |
| 前提 | 项目报备通过，项目上的智能家居方案已经明确，并且准备开始签订合同 |
| 效果 | 创建 Customer，关联来源线索、项目报备和商机 |
| 风险 | 高 |

### 6.10 submit_project_registration（提交项目报备）

| 项 | 内容 |
| --- | --- |
| 主体 | 业务经理 |
| 前提 | 线索存在明确项目名称，且具备基础项目信息 |
| 效果 | 创建或提交 ProjectRegistration，状态变为 submitted |
| 风险 | 高 |

### 6.11 review_project_registration（审核项目报备）

| 项 | 内容 |
| --- | --- |
| 主体 | 销售管理部 |
| 前提 | ProjectRegistration 状态为 submitted |
| 效果 | 检查同一区域内是否已有其他人报备过同一项目；报备状态变为 needs_more_info、approved 或 rejected，并记录审核意见和冲突报备 |
| 风险 | 高 |

### 6.12 convert_rejected_registration_to_potential_customer（报备不通过转潜在客户）

| 项 | 内容 |
| --- | --- |
| 主体 | 业务经理、销售管理部 |
| 前提 | ProjectRegistration 状态为 rejected，且线索仍具备后续培育价值 |
| 效果 | 创建 PotentialCustomer，关联来源线索和项目报备，保留后续跟进提醒 |
| 风险 | 高 |

## 7. AI 边界

| 操作类型 | AI 权限 |
| --- | --- |
| 查询、总结、分析 | 可直接执行 |
| 字段提取、跟进摘要、下一步建议 | 可生成草稿 |
| 创建提醒 | 可按租户策略自动执行 |
| 展会扫码生成线索 | 系统可自动执行 |
| 按地区分配业务经理 | 可按规则自动执行，冲突时人工处理 |
| 修改线索状态 | 默认需要人确认 |
| 提交项目报备 | 必须人确认 |
| 审核项目报备 | 禁止 AI 自动执行，只能辅助分析 |
| 报备不通过转潜在客户 | 必须人确认 |
| 线索转商机 | 必须人确认 |
| 商机转客户 | 必须人确认 |
| 修改客户关键字段 | 必须人确认 |

## 8. 待确认问题

1. 报备有效期多久？原报备在什么条件下失效？
2. 跟进 SLA 如何定义？
3. 是否需要自动发送展会欢迎语或产品资料？
