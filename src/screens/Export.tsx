import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { demoPayload } from '../demo/fake'
import { formatDay } from '../domain/day'
import { prepareExport, rememberExport } from '../exchange/export'
import { isDemo } from '../storage/local'

type Prepared = Awaited<ReturnType<typeof prepareExport>>

export function ExportScreen() {
  const { user } = useUser()
  const { day = '' } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState<Prepared & { urls: string[] }>()
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [showText, setShowText] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    let urls: string[] = []
    setError('')
    prepareExport(user!.id, user!.name, day).then((p) => {
      urls = p.files.map((f) => URL.createObjectURL(f))
      if (alive) setData({ ...p, urls })
    }, (e: Error) => alive && setError(e.message))
    return () => { alive = false; urls.forEach((u) => URL.revokeObjectURL(u)) }
  }, [user!.id, day, attempt])

  if (error) return <div className="card error">{error}<button className="block" onClick={() => setAttempt((n) => n + 1)}>Thử lại</button></div>
  if (!data) return <div className="card">Đang chuẩn bị…</div>

  async function copy() {
    rememberExport(data!.record)
    try {
      await navigator.clipboard.writeText(data!.prompt)
      setMessage('Đã sao chép. Mở Claude và dán vào ô chat.')
    } catch {
      setShowText(true)
      setMessage('Máy không cho sao chép tự động. Hãy giữ vào ô bên dưới rồi chọn tất cả và sao chép.')
    }
  }
  async function share() {
    rememberExport(data!.record)
    try { await navigator.share({ files: data!.files }) } catch (e) {
      if ((e as Error).name !== 'AbortError') setMessage('Không chia sẻ được. Hãy tải từng ảnh bên dưới.')
    }
  }
  const canShare = data.files.length > 0 && !!navigator.canShare?.({ files: data.files })

  return (
    <>
      <h1>Gửi cho Claude: {formatDay(day)}</h1>
      <p className="muted">Lời nhắc có hồ sơ sức khỏe của {user!.name}. Chỉ dán vào tài khoản bạn tin tưởng.</p>
      <div className="card">
        <h2>1. Sao chép lời nhắc</h2>
        <button className="primary block" onClick={() => void copy()}>Sao chép lời nhắc</button>
        <button className="small" onClick={() => { rememberExport(data.record); setShowText((s) => !s) }}>Xem nội dung</button>
        {showText && <textarea className="mono" readOnly rows={10} value={data.prompt} onFocus={(e) => e.target.select()} />}
      </div>
      {data.files.length > 0 && (
        <div className="card">
          <h2>2. Gửi {data.files.length} ảnh</h2>
          {canShare && <button className="primary block" onClick={() => void share()}>Chia sẻ ảnh</button>}
          <div className="row">
            {data.urls.map((url, i) => (
              <a key={url} href={url} download={data.files[i].name} onClick={() => rememberExport(data.record)} style={{ width: 90 }}>
                <img className="photo" src={url} alt={`Tải ảnh ${i + 1}`} />
              </a>
            ))}
          </div>
          <p className="muted">Bấm vào ảnh để tải về, rồi đính kèm trong Claude. Có thể dùng ảnh gốc trong thư viện theo đúng thứ tự.</p>
        </div>
      )}
      <div className="card">
        <h2>{data.files.length ? 3 : 2}. Gửi trong Claude</h2>
        <p>Claude sẽ tự gửi kết quả về app. Sau đó quay lại đây.</p>
        <Link className="button block" to="/receive">Nhận kết quả</Link>
      </div>
      {message && <div className="card brand" role="status">{message}</div>}
      {isDemo() && (
        <button className="block" onClick={() => { rememberExport(data.record); navigate('/receive', { state: { pasted: JSON.stringify(demoPayload(data.record)) } }) }}>
          Chế độ thử: tạo kết quả giả
        </button>
      )}
    </>
  )
}
