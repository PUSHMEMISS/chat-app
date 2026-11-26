export type ApprovalView = {
  id: string
  approved?: boolean
  requestReason?: string
  reason?: string
}

export type ToolPartView = {
  type: string
  toolCallId?: string
  toolName?: string
  title?: string
  state?:
    | 'input-streaming'
    | 'input-available'
    | 'approval-requested'
    | 'approval-responded'
    | 'output-available'
    | 'output-error'
    | 'output-denied'
  input?: unknown
  output?: unknown
  errorText?: string
  approval?: ApprovalView
}

export type TextPartView = { type: 'text'; text: string }

export type MessagePartView = TextPartView | ToolPartView | { type: string; [key: string]: unknown }

export function isTextPart(part: MessagePartView): part is TextPartView {
  return part.type === 'text' && typeof (part as TextPartView).text === 'string'
}

export function isToolPart(part: MessagePartView): part is ToolPartView {
  return part.type.startsWith('tool-') || part.type === 'dynamic-tool'
}
