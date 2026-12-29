import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { InboxItem, SavePayload } from '../../shared/schema'
import { ResultView } from '../components/ResultView'
import { formatDay } from '../domain/day'
import { removeFromInbox } from '../exchange/inbox'
import { buildResult, commitResult, findExport, parsePasted } from '../exchange/import'
import { loadDevice, saveDevice } from '../storage/local'

type Preview = Awaited<ReturnType<typeof buildResult>>

export function Receive({ inbox, refresh }: { inbox: { items: InboxItem[]; error?: string }; refresh: () => Promise<void> }) {
  const navigate = useNavigate()
  const pasted = (useLocation().state as { pasted?: string } | null)?.pasted
  const [preview, setPreview] = useState<Preview>()
  const [text, setText] = useState(pasted ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try { await task() } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }
  const open = (payload: SavePayload) => run(async () => { setPreview(await buildResult(payload)); window.scrollTo(0, 0) })
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => { if (pasted) void run(async () => setPreview(await buildResult(parsePasted(pasted)))) }, [pasted])

  const save = () => run(async () => {
    const done = await commitResult(preview!)
    const device = loadDevice()!
    saveDevice({ ...device, activeUserId: preview!.user.id })
    // Đã lưu trên máy. Nếu chưa xóa được bản trên server thì nó tự hết hạn sau 7 ngày.
    try {
      if (done.length) await removeFromInbox(done)
    } catch { /* bỏ qua: dữ liệu đã lưu an toàn */ }
    await refresh()
    navigate(`/result/${preview!.record.day}`)
  })

  if (preview) {
    return (
      <>
        <h1>Xem trước: {preview.user.name}, {formatDay(preview.record.day)}</h1>
        {error && <div className="card error">{error}</div>}
        <ResultView result={preview.result} />
        <p className="muted">Bấm Lưu thì ảnh và mục đang chờ của ngày này mới được xóa.</p>
        <button className="primary block big" disabled={busy} onClick={() => void save()}>Lưu kết quả</button>
        <button className="block" disabled={busy} onClick={() => setPreview(undefined)}>Chưa lưu</button>
      </>
    )
  }

  return (
    <>
      <h1>Nhận kết quả</h1>
      {inbox.items.map((item) => {
        const found = findExport(item.exportId)
        return (
          <div className="card" key={item.exportId}>
            <p>{found ? `${found.user.name}, ${formatDay(item.day)}` : `Kết quả không khớp máy này (${item.day})`}</p>
            <div className="row">
              {found && <button className="primary grow" disabled={busy} onClick={() => void open(item)}>Xem trước</button>}
              <button className="danger" disabled={busy} onClick={() => {
                if (confirm('Bỏ kết quả này?')) void run(async () => { await removeFromInbox([item.exportId]); await refresh() })
              }}>Bỏ</button>
            </div>
          </div>
        )
      })}
      {!inbox.items.length && <div className="card">Chưa có kết quả nào trong hộp thư.</div>}
      {inbox.error && <div className="card error">{inbox.error}</div>}
      <button className="block" disabled={busy} onClick={() => void run(refresh)}>{busy ? 'Đang kiểm tra…' : 'Kiểm tra lại'}</button>
      <div className="card">
        <h2>Hoặc dán kết quả bằng tay</h2>
        <textarea className="mono" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Dán câu trả lời JSON của Claude vào đây" />
        <button className="block" disabled={!text.trim() || busy} onClick={() => void run(async () => setPreview(await buildResult(parsePasted(text))))}>Đọc kết quả</button>
      </div>
      {error && <div className="card error">{error}</div>}
    </>
  )
}
