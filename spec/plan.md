# AI 原生智能家居 CRM - 技术实施计划 v0.1

| 字段 | 内容 |
| --- | --- |
| 版本 | v0.1 |
| 状态 | 草案 |
| 输入来源 | `business-context.md`、`ontology.md`、`functional-spec.md`、`constitution.md` |
| 最近更新 | 2026-06-04 |

## 1. 技术目标

MVP 技术目标：

- 支持公有云 SaaS 多租户交付。
- 支持展会扫码线索进入、地区分配、业务经理跟进、项目报备审核、潜在客户、商机、合作客户闭环。
- 支持 AI Copilot 读取业务对象、生成建议、预填草稿，并通过受控 Tool 调用业务 API。
- 支持高风险写入人在回路，所有关键操作有审计日志。
- 支持后续扩展到方案、报价、合同、回款和私有化部署。

## 2. 推荐技术栈

| 层级 | 技术选择 | 说明 |
| --- | --- | --- |
| 前端 | Next.js + React + TypeScript | 构建业务界面、工作台、扫码表单、Copilot 交互 |
| UI | Ant Design / ProComponents | CRM 类后台效率高，表格、表单、权限组件成熟 |
| 后端 | FastAPI + Python | 业务 API、Ontology Actions、AI Tool 执行层 |
| 数据库 | PostgreSQL | 多租户业务数据、JSONB 扩展字段、审计日志 |
| 缓存/队列 | Redis | 提醒任务、异步 AI 任务、限流、短期缓存 |
| ORM/迁移 | SQLAlchemy + Alembic | Python 后端数据访问和版本迁移 |
| AI 交互 | Vercel AI SDK + 后端 Tool API | 前端流式体验，后端执行真实业务 Action |
| 对象存储 | S3 兼容存储 | 后续保存附件、招投标材料、通话转写文件 |
| 部署 | Docker Compose 起步，后续 Kubernetes/云托管 | MVP 先快速交付，保留扩展空间 |
| 观测 | OpenTelemetry + 结构化日志 | API、AI Tool、审计和错误追踪 |

选型原则：

- 业务语义在后端 Ontology/Action 层，不藏在前端。
- AI 不直接改库，只能调用后端受控 API。
- 前端负责低摩擦交互，后端负责权限、规则和审计。
- 多租户隔离从第一天进入数据模型和 API 设计。

参考：

- Next.js: https://nextjs.org/docs
- FastAPI: https://fastapi.tiangolo.com/
- PostgreSQL: https://www.postgresql.org/docs/
- Vercel AI SDK: https://ai-sdk.dev/docs

## 3. 总体架构

```mermaid
flowchart TB
  subgraph Client[用户层]
    Browser[浏览器/移动端]
    QR[展会扫码表单]
  end

  subgraph Frontend[Next.js 前端]
    Workspace[业务经理工作台]
    AdminUI[管理后台]
    CopilotUI[AI Copilot UI]
    BFF[AI Streaming / BFF Routes]
  end

  subgraph Backend[FastAPI 后端]
    Auth[认证与权限]
    CRM[CRM 业务 API]
    Ontology[Ontology Action Registry]
    ToolExec[AI Tool Executor]
    Rules[规则引擎]
    Audit[审计日志]
  end

  subgraph Data[数据层]
    PG[(PostgreSQL)]
    Redis[(Redis)]
    ObjectStore[(对象存储)]
  end

  subgraph External[外部系统]
    LLM[LLM Provider]
    Tender[招投标材料/链接]
  end

  Browser --> Frontend
  QR --> Frontend
  Frontend --> Backend
  CopilotUI --> BFF
  BFF --> LLM
  BFF --> ToolExec
  ToolExec --> Ontology
  ToolExec --> CRM
  CRM --> PG
  Rules --> PG
  Audit --> PG
  Backend --> Redis
  Backend --> ObjectStore
  CRM --> Tender
```

## 4. 后端边界

后端拆分为逻辑模块，不急于微服务化。

| 模块 | 职责 |
| --- | --- |
| Identity | 租户、用户、组织、角色、权限 |
| Lead | 展会线索、地区分配、跟进 |
| Registration | 项目报备、查重、审核 |
| PotentialCustomer | 潜在客户沉淀和再报备 |
| Opportunity | 商机阶段、方案字段、转客户 |
| Customer | 合作客户 |
| Reminder | 跟进提醒和待办 |
| AI | Copilot 会话、Tool 调用、AI 输出审计 |
| Config | 展会、区域、规则、AI 策略 |
| Audit | 操作日志、变更记录 |

## 5. AI Agent 架构

### 5.1 工作流

```mermaid
sequenceDiagram
  participant User as 用户
  participant UI as Copilot UI
  participant LLM as LLM
  participant Tool as Tool Executor
  participant API as Business API
  participant DB as PostgreSQL

  User->>UI: 自然语言请求
  UI->>LLM: 发送上下文和可用 Tool
  LLM->>Tool: 请求调用 Tool
  Tool->>API: 校验权限/规则/租户
  API->>DB: 查询或生成草稿
  DB-->>API: 返回数据
  API-->>Tool: Tool 结果
  Tool-->>LLM: 结构化结果
  LLM-->>UI: 输出摘要/建议/草稿
  User->>UI: 确认高风险动作
  UI->>API: 执行业务 Action
```

### 5.2 AI 边界

| 操作 | AI 权限 |
| --- | --- |
| 查询、总结、分析 | 可直接执行 |
| 字段提取、跟进摘要、报备资料检查 | 生成草稿 |
| 创建提醒 | 可按租户策略自动执行 |
| 提交项目报备 | 必须人确认 |
| 审核项目报备 | AI 禁止执行，只能辅助分析 |
| 线索转商机 | 必须人确认 |
| 报备失败转潜客 | 必须人确认 |
| 商机转合作客户 | 必须人确认 |

## 6. 多租户策略

MVP 使用单库共享表、多租户字段隔离：

- 所有业务表必须包含 `tenant_id`。
- 所有 API 必须从认证上下文解析 `tenant_id`。
- 所有查询必须自动带租户过滤。
- 审计日志必须包含 `tenant_id`。
- 后续大客户可演进为独立库或独立 schema。

暂不启用 PostgreSQL RLS 作为第一阶段强依赖，但数据访问层必须预留统一租户过滤封装。

## 7. 权限策略

权限分两层：

| 类型 | 说明 |
| --- | --- |
| 功能权限 | 用户能否访问页面或执行 Action |
| 数据权限 | 用户能看哪些区域、团队、自己的数据 |

MVP 数据权限范围：

- self_only
- current_region
- current_and_child_regions
- team
- all

所有高风险 Action 必须校验功能权限、数据权限和业务规则。

## 8. 关键技术风险

| 风险 | 影响 | 应对 |
| --- | --- | --- |
| AI 判断误导业务 | 错误转状态或误报备 | AI 只建议，高风险动作人确认 |
| 多租户数据串租 | 严重安全风险 | `tenant_id` 强制过滤、审计、测试 |
| 报备查重不准 | 重复项目或误拦截 | 规则 + AI 辅助，最终销售管理部判断 |
| 表单字段过多影响扫码转化 | 展会转化下降 | 保持最小字段，后续业务经理补充 |
| 区域分配规则复杂 | 线索错分 | 默认轮询 + 人工调整 + 分配日志 |
| 方案/报价后续复杂化 | 商机字段膨胀 | MVP 字段化，二期独立对象 |

## 9. 阶段计划

### Phase 0：Spec 冻结

输出：

- `business-context.md`
- `ontology.md`
- `functional-spec.md`
- `plan.md`
- `api-spec.md`
- `data-model.md`
- `tasks.md`

### Phase 1：基础工程

目标：

- 初始化前后端项目
- 建立数据库迁移
- 实现租户、用户、角色、权限基础
- 实现审计日志

### Phase 2：MVP 主链路

目标：

- 展会活动和扫码线索
- 地区分配
- 今日工作台
- 线索详情和跟进
- 项目报备提交和审核
- 潜在客户、商机、合作客户

### Phase 3：AI Copilot

目标：

- 线索摘要
- 字段提取
- 状态建议
- 跟进建议
- 报备资料检查
- 重复项目辅助分析

### Phase 4：看板和配置

目标：

- 管理看板
- 展会、区域、分配规则、AI 策略配置
- 操作日志和质量监控

## 10. MVP 验收标准

1. 展会扫码提交后可自动生成线索。
2. 线索可按公司地址分配到区域业务经理。
3. 业务经理可在今日工作台处理新线索和待跟进。
4. AI 可生成线索摘要、状态建议、跟进草稿。
5. 业务经理可发起项目报备。
6. 销售管理部可审核报备，并查看疑似重复项目。
7. 报备资料不足可进入待补充资料状态。
8. 报备重复或不通过可转为潜在客户，且由原业务经理维护。
9. 报备通过可创建商机。
10. 商机方案明确且准备签约后可转合作客户。
11. 所有关键动作有审计日志。
12. 基础看板可查看已确认 MVP 指标。

