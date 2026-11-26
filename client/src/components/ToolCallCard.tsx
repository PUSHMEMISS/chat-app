import type { ToolPartView } from '../types'

type Props = {
  part: ToolPartView
  onApprove: (approved: boolean, reason?: string) => void
}

const stateMeta: Record<string, { label: string; tone: string; hint: string }> = {
  'input-streaming': { label: '准备参数', tone: 'pending', hint: '模型正在生成工具入参' },
  'input-available': { label: '待执行', tone: 'running', hint: '参数就绪，等待执行' },
  'approval-requested': { label: '等待审批', tone: 'approval', hint: '高危操作已暂停' },
  'approval-responded': { label: '已响应', tone: 'running', hint: '审批结果已回传' },
  'output-available': { label: '执行成功', tone: 'success', hint: '工具已返回结果' },
  'output-error': { label: '执行失败', tone: 'error', hint: '工具抛出了错误' },
  'output-denied': { label: '已驳回', tone: 'denied', hint: '用户拒绝执行，未产生副作用' },
}

function pretty(value: unknown): string {
  if (value === undefined) return '—'
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export default function ToolCallCard({ part, onApprove }: Props) {
  const state = part.state ?? 'input-streaming'
  const meta = stateMeta[state] ?? stateMeta['input-streaming']!
  const name = part.toolName ?? part.title ?? part.type.replace(/^tool-/, '')

  return (
    <section className={`tool-card tool-${meta.tone}`} aria-label={`工具调用 ${name}`}>
      <header className="tool-card__head">
        <div className="tool-card__icon" aria-hidden="true">
          {meta.tone === 'success' ? '✓' : meta.tone === 'error' ? '!' : meta.tone === 'approval' ? '!' : '◇'}
        </div>
        <div className="tool-card__title">
          <strong>{part.title ?? name}</strong>
          <code>{name}</code>
        </div>
        <span className="tool-card__state">
          <span className="state-dot" />
          {meta.label}
        </span>
      </header>

      <p className="tool-card__hint">{meta.hint}</p>

      <details className="tool-card__details" open={state === 'output-available' || state === 'output-error'}>
        <summary>输入参数</summary>
        <pre>{pretty(part.input)}</pre>
      </details>

      {(state === 'output-available' || state === 'output-error') && (
        <details className="tool-card__details" open>
          <summary>{state === 'output-error' ? '错误信息' : '返回结果'}</summary>
          <pre>{state === 'output-error' ? (part.errorText ?? '未知错误') : pretty(part.output)}</pre>
        </details>
      )}

      {state === 'approval-requested' && (
        <div className="tool-card__approval">
          <p>{part.approval?.requestReason ?? '这个操作需要你确认后才能继续'}</p>
          <div className="tool-card__actions">
            <button type="button" className="btn btn-primary" onClick={() => onApprove(true)}>
              确认执行
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => onApprove(false, '用户驳回')}>
              驳回
            </button>
          </div>
        </div>
      )}

      <footer className="tool-card__id">call id · {part.toolCallId ?? '—'}</footer>
    </section>
  )
}
