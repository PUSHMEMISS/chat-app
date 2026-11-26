# Agent 交互实验室

按 `D:/download/agent-frontend-route-plan.md` 的 **W1–W2** 落地的前端练习项目。

路线定位：专攻 Agent 产品的交互层，不先卷后端和模型训练。当前版本用本地模拟流驱动，不需要 API Key，也不会产生模型费用。

## 启动

```bash
npm install
npm run dev
```

打开 http://127.0.0.1:5173 。前端 5173，后端 8787，Vite 把 `/api` 代理到后端。

其他命令：

```bash
npm run typecheck     # 类型检查
npm run build         # 类型检查 + 生产构建
npm run test:smoke    # 端到端冒烟测试（需要 dev 服务已启动）
```

## 三个演示入口

| 点击建议 | 触发内容 | 对应验收点 |
| --- | --- | --- |
| 用 JS 写一个 fetch SSE 的例子 | 流式 Markdown + 代码高亮 | W1 |
| 查一下 1 号设备温度 | 安全工具调用，卡片走 `input-streaming → input-available → output-available` | W2 |
| 把 1 号产线停机 | 高危操作停在 `approval-requested`，等你确认或驳回 | W2 HITL |

审批通过后会自动续跑，卡片变成 `output-available`；驳回则变成 `output-denied`，不会执行任何模拟指令。

## 代码结构

```text
client/
  index.html               Vite 入口
  src/
    App.tsx                useChat、输入框、审批回调
    components/
      ChatMessage.tsx      文本/Markdown 与工具卡片按 parts 顺序渲染
      ToolCallCard.tsx     工具状态机可视化 + 审批按钮
    types.ts               工具 part 的本地视图类型
server/
  index.ts                 Express + AI SDK UI Message Stream（SSE）端点
  mock-agent.ts            模拟流式文本、工具调用、审批中断与恢复
scripts/
  smoke-test.mjs           用 AbstractChat 跑完整客户端状态机
```

服务端用 `createUIMessageStream` + `pipeUIMessageStreamToResponse` 输出 AI SDK 的 UI Message Stream 协议，前端 `useChat` 直接消费。也就是说：以后换成真模型，只需要改服务端，`client/src/` 基本不动。

## 接真实模型（后续）

1. 安装 `@ai-sdk/openai-compatible`（或对应厂商 provider）。
2. 在 `server/` 用 `streamText` + `toUIMessageStream()` 替换 `mock-agent.ts` 的文本生成部分，工具定义保留。
3. API Key 只写进服务端环境变量（如 `.env` 的 `DEEPSEEK_API_KEY`），不要放进前端代码。

## 当前状态

- [x] W1：`useChat` + SSE 流式渲染，Markdown / 代码高亮
- [x] W2：工具调用过程卡片（pending → running → success/error）+ 执行前人工确认
- [ ] W3–W5：Trace 数据模型与可视化面板
- [ ] W6–W8：Generative UI 与深度 HITL
- [ ] W9–W10：Eval / 多 Agent 看板

冒烟测试覆盖：流式完成、安全工具结果、审批通过后自动续跑、驳回后不执行。
