import type { UIMessage, UIMessageChunk } from 'ai'

type Writer = { write: (part: UIMessageChunk) => void }

export type ApprovalResume = {
  toolCallId: string
  approvalId: string
  toolName: string
  input: Record<string, unknown>
  approved: boolean
  reason?: string
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function textOf(message: UIMessage | undefined): string {
  if (!message) return ''
  return message.parts
    .filter((part) => part.type === 'text')
    .map((part) => ('text' in part ? part.text : ''))
    .join('')
}

export function lastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === 'user') return textOf(messages[i])
  }
  return ''
}

type ToolPartLike = {
  type: string
  toolCallId?: string
  toolName?: string
  input?: unknown
  approval?: { id?: string; approved?: boolean; reason?: string }
}

export function findApprovalResume(messages: UIMessage[]): ApprovalResume | undefined {
  const last = messages[messages.length - 1]
  if (last?.role !== 'assistant') return undefined

  for (const raw of last.parts) {
    const part = raw as ToolPartLike
    if (!part.type.startsWith('tool-') && part.type !== 'dynamic-tool') continue
    if (typeof part.approval?.approved !== 'boolean') continue
    if (!part.toolCallId || !part.approval.id) continue

    return {
      toolCallId: part.toolCallId,
      approvalId: part.approval.id,
      toolName: part.toolName ?? part.type.replace(/^tool-/, ''),
      input: (part.input ?? {}) as Record<string, unknown>,
      approved: part.approval.approved,
      reason: part.approval.reason,
    }
  }
  return undefined
}

async function streamText(writer: Writer, id: string, text: string, delay = 16): Promise<void> {
  writer.write({ type: 'text-start', id })
  const step = 3
  for (let i = 0; i < text.length; i += step) {
    writer.write({ type: 'text-delta', id, delta: text.slice(i, i + step) })
    await sleep(delay)
  }
  writer.write({ type: 'text-end', id })
}

async function streamToolInput(
  writer: Writer,
  toolCallId: string,
  toolName: string,
  title: string,
  input: Record<string, unknown>,
): Promise<void> {
  writer.write({ type: 'tool-input-start', toolCallId, toolName, title })
  const json = JSON.stringify(input)
  const step = 6
  for (let i = 0; i < json.length; i += step) {
    writer.write({ type: 'tool-input-delta', toolCallId, inputTextDelta: json.slice(i, i + step) })
    await sleep(24)
  }
  await sleep(220)
  writer.write({ type: 'tool-input-available', toolCallId, toolName, input, title })
}

const needsApproval = (prompt: string) => /停机|停线|关停|重启|shutdown|停掉/i.test(prompt)
const wantsSensor = (prompt: string) => /温度|传感器|设备|读数|sensor|振动/i.test(prompt)

export async function runMockAgent(writer: Writer, prompt: string): Promise<void> {
  if (needsApproval(prompt)) {
    const toolCallId = `call_shutdown_${Date.now()}`
    const input = { line: '1号产线', reason: prompt.slice(0, 60) }

    await streamText(writer, 'intro', '收到。停机属于高危操作，我先把指令整理成工具调用，交给你确认后再执行。\n\n')
    await streamToolInput(writer, toolCallId, 'requestLineShutdown', '请求停机', input)
    writer.write({
      type: 'tool-approval-request',
      approvalId: `approval_${toolCallId}`,
      toolCallId,
      reason: '停机将中断生产，需要人工确认后才能执行',
    })
    return
  }

  if (wantsSensor(prompt)) {
    const toolCallId = `call_sensor_${Date.now()}`
    const input = { deviceId: 'EQ-01', metric: 'temperature' }
    const output = {
      deviceId: 'EQ-01',
      metric: 'temperature',
      value: 78.6,
      unit: '°C',
      threshold: 85,
      updatedAt: new Date().toISOString(),
    }

    await streamText(writer, 'intro', '我先读一下设备传感器的实时数据。\n\n')
    await streamToolInput(writer, toolCallId, 'readSensor', '读取设备温度', input)
    await sleep(550)
    writer.write({ type: 'tool-output-available', toolCallId, output })
    await streamText(
      writer,
      'summary',
      '读到了：**EQ-01 当前温度 78.6°C**，安全阈值 85°C，暂时正常。\n\n| 指标 | 数值 | 状态 |\n| --- | --- | --- |\n| 温度 | 78.6°C | 正常 |\n| 振动 | 2.1 mm/s | 正常 |\n',
    )
    return
  }

  await streamText(
    writer,
    'answer',
    '这是一个**本地模拟流式响应**，不消耗 API Key，用来练习 W1 的渲染链路。\n\n真实项目里这里换成模型输出即可，前端不用改：\n\n```js\nconst res = await fetch(\'/api/chat\')\nconst reader = res.body.getReader()\nwhile (true) {\n  const { done, value } = await reader.read()\n  if (done) break\n  console.log(new TextDecoder().decode(value))\n}\n```\n\n试试问我「查一下 1 号设备温度」，或者「把 1 号产线停机」。',
    12,
  )
}

export async function resumeAfterApproval(writer: Writer, resume: ApprovalResume): Promise<void> {
  if (resume.approved) {
    await sleep(500)
    writer.write({
      type: 'tool-output-available',
      toolCallId: resume.toolCallId,
      output: {
        ok: true,
        line: resume.input.line ?? '1号产线',
        commandId: `CMD-${Date.now().toString().slice(-6)}`,
        message: '停机指令已下发（模拟）',
      },
    })
    await streamText(
      writer,
      'approved',
      `审批通过，已下发停机指令。\n\n- 目标：${String(resume.input.line ?? '1号产线')}\n- 指令号：CMD-${Date.now().toString().slice(-6)}\n\n这一步没有真的碰任何设备，只是演示 HITL 的中断与恢复。`,
    )
    return
  }

  writer.write({ type: 'tool-output-denied', toolCallId: resume.toolCallId })
  await streamText(
    writer,
    'denied',
    '你驳回了这次请求，**停机指令没有执行**。\n\n这就是 Human-in-the-loop 的意义：模型可以提议，但危险动作由人拍板。',
  )
}
