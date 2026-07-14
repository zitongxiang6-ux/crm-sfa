# AI 自然语言查询接入设计

## 当前已落地

- 前端 AI 对话框调用 `POST /api/v1/ai/query`。
- 后端将自然语言解析成白名单 intent，再查询线索和客户。
- 返回内容包含 `answer`、`intent`、`results` 和 `next_steps`。
- 当前解析器是规则版，可直接替换为大模型结构化输出。

## 推荐架构

1. 用户在 AI 对话框输入自然语言。
2. 后端调用大模型，把自然语言转换成结构化 intent。
3. 后端校验 intent，只允许查询预定义实体和字段。
4. 后端用 ORM 查询数据库，不让大模型直接生成 SQL。
5. 后端将查询结果交给大模型生成自然语言总结。
6. 前端展示总结和命中记录。

## Intent 示例

```json
{
  "target": "leads",
  "keyword": "杭州",
  "lead_status": "project_identified",
  "customer_status": null,
  "has_project": true,
  "count_only": false,
  "limit": 8
}
```

## 后续接入大模型步骤

1. 在 `.env` 增加模型配置，例如：

```env
OPENAI_API_KEY=你的key
AI_MODEL=gpt-4.1-mini
```

2. 在后端新增 `app/services/ai_intent.py`：

- 输入：用户自然语言
- 输出：严格 JSON intent
- 失败时回退到当前规则解析器

3. 保留 `/api/v1/ai/query` 的数据库查询层。

- 只信任后端白名单字段
- 不允许模型直接拼 SQL
- 对结果数量做 limit

4. 后续可扩展查询对象：

- 商机
- 项目报备
- 跟进记录
- 客户生命周期

## 可支持的示例问法

- 查询有项目的线索
- 查杭州客户
- 线索和客户各有多少
- 查张明负责的客户
- 查预算大于 100 万的线索
- 最近有哪些已转客户的商机
