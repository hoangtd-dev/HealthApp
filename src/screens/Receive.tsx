import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { InboxItem, SavePayload } from '../../shared/schema'
import { Icon } from '../components/Icon'
import { ResultView } from '../components/ResultView'
import { ask, Banner, Empty } from '../components/ui'
import { formatDay } from '../domain/day'
import { removeFromInbox } from '../exchange/inbox'
import { buildResult, commitResult, findExport, parsePasted } from '../exchange/import'
import { loadDevice, loadProfile, saveDevice } from '../storage/local'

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
    navigate(preview!.record.quick ? '/' : `/result/${preview!.record.day}`)
  })

  async function paste() {
    setError('')
    try { setText(await navigator.clipboard.readText()) } catch { setError('Máy không cho đọc clipboard. Hãy giữ vào ô bên dưới rồi chọn Dán.') }
  }
  async function discard(id: string) {
    if (await ask({ title: 'Bỏ kết quả này?', ok: 'Bỏ kết quả', danger: true })) {
      await run(async () => { await removeFromInbox([id]); await refresh() })
    }
  }

  if (preview) {
    return (
      <>
        <button className="back" disabled={busy} onClick={() => setPreview(undefined)}><Icon name="back" />Chưa lưu</button>
        <h1>{preview.record.quick ? 'Kiểm tra giữa ngày' : 'Xem trước'}</h1>
        <p className="muted">{preview.user.name} · {formatDay(preview.record.day)}. {preview.record.quick ? 'Lưu để xem ở Hôm nay. Ảnh được giữ lại để phân tích cuối ngày.' : 'Bấm Lưu thì ảnh đang chờ của ngày này mới được xóa.'}</p>
        {error && <Banner tone="error">{error}</Banner>}
        <ResultView result={preview.result} profile={loadProfile(preview.user.id)!} quick={preview.record.quick} />
        <button className="btn primary block" disabled={busy} onClick={() => void save()}><Icon name="check" />Lưu kết quả</button>
      </>
    )
  }

  return (
    <>
      <button className="back" onClick={() => navigate('/')}><Icon name="back" />Hôm nay</button>
      <h1>Nhận kết quả</h1>
      {inbox.items.map((item) => {
        const found = findExport(item.exportId)
        return (
          <div className="card" key={item.exportId}>
            <div className="card-head">
              <span className={`badge${found ? '' : ' warn'}`}><Icon name={found ? 'spark' : 'alert'} /></span>
              <h2>{found ? `${found.user.name} · ${formatDay(item.day)}` : `Không khớp máy này (${item.day})`}</h2>
              <button className="icon-btn" aria-label="Bỏ kết quả" disabled={busy} onClick={() => void discard(item.exportId)}><Icon name="trash" /></button>
            </div>
            {found && <button className="btn primary block" disabled={busy} onClick={() => void open(item)}>Xem trước</button>}
          </div>
        )
      })}
      {!inbox.items.length && <Empty icon="spark" title="Chưa có kết quả mới"><p className="muted">Gửi xong trong Claude rồi chạm kiểm tra lại.</p></Empty>}
      {inbox.error && <Banner tone="error">{inbox.error}</Banner>}
      <button className="btn block" disabled={busy} onClick={() => void run(refresh)}>{busy ? 'Đang kiểm tra…' : 'Kiểm tra lại'}</button>

      <h3>Hoặc dán bằng tay</h3>
      <div className="card">
        <button className="btn soft block" onClick={() => void paste()}><Icon name="paste" />Dán câu trả lời của Claude</button>
        <textarea className="input field" aria-label="Câu trả lời của Claude" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="Nội dung JSON" />
        <button className="btn block" disabled={!text.trim() || busy} onClick={() => void run(async () => setPreview(await buildResult(parsePasted(text))))}>Đọc kết quả</button>
      </div>
      {error && <Banner tone="error">{error}</Banner>}
    </>
  )
}
