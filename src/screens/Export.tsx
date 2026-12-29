import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useUser } from '../app/hooks'
import { Icon } from '../components/Icon'
import { Banner } from '../components/ui'
import { demoPayload } from '../demo/fake'
import { formatDay } from '../domain/day'
import { prepareExport, rememberExport } from '../exchange/export'
import { isDemo } from '../storage/local'

type Prepared = Awaited<ReturnType<typeof prepareExport>>

const Num = ({ n, done }: { n: number; done?: boolean }) => (
  <span className={`step-num${done ? ' done' : ''}`}>{done ? <Icon name="check" size={18} /> : n}</span>
)

export function ExportScreen() {
  const { user } = useUser()
  const { day = '' } = useParams()
  const quick = useSearchParams()[0].has('quick')
  const navigate = useNavigate()
  const [data, setData] = useState<Prepared & { urls: string[] }>()
  const [error, setError] = useState('')
  const [problem, setProblem] = useState('')
  const [copied, setCopied] = useState(false)
  const [shared, setShared] = useState(false)
  const [showText, setShowText] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    let urls: string[] = []
    setError('')
    prepareExport(user!.id, user!.name, day, quick).then((p) => {
      urls = p.files.map((f) => URL.createObjectURL(f))
      if (alive) setData({ ...p, urls })
    }, (e: Error) => alive && setError(e.message))
    return () => { alive = false; urls.forEach((u) => URL.revokeObjectURL(u)) }
  }, [user!.id, day, quick, attempt])

  if (error) return <><Banner tone="error">{error}</Banner><button className="btn primary block" onClick={() => setAttempt((n) => n + 1)}>Thử lại</button></>
  if (!data) return <div className="card">Đang chuẩn bị…</div>

  async function copy() {
    rememberExport(data!.record)
    setProblem('')
    try {
      await navigator.clipboard.writeText(data!.prompt)
      setCopied(true)
    } catch {
      setShowText(true)
      setProblem('Máy không cho sao chép tự động. Hãy giữ vào khung bên dưới rồi chọn Sao chép.')
    }
  }
  async function share() {
    rememberExport(data!.record)
    setProblem('')
    try { await navigator.share({ files: data!.files }); setShared(true) } catch (e) {
      if ((e as Error).name !== 'AbortError') setProblem('Không chia sẻ được. Hãy chạm từng ảnh bên dưới để tải về.')
    }
  }
  const canShare = data.files.length > 0 && !!navigator.canShare?.({ files: data.files })

  return (
    <>
      <button className="back" onClick={() => navigate('/')}><Icon name="back" />Hôm nay</button>
      <h1>{quick ? 'Kiểm tra giữa ngày' : 'Gửi cho Claude'}</h1>
      <p className="muted">{formatDay(day)} · lời nhắc có hồ sơ sức khỏe của {user!.name}.</p>
      {problem && <Banner tone="error">{problem}</Banner>}

      <div className="card">
        <div className="card-head"><Num n={1} done={copied} /><h2>Sao chép lời nhắc</h2></div>
        <button className={`btn block ${copied ? '' : 'primary'}`} onClick={() => void copy()}>
          <Icon name={copied ? 'check' : 'copy'} />{copied ? 'Đã sao chép' : 'Sao chép lời nhắc'}
        </button>
        <button className="btn ghost small block" onClick={() => { rememberExport(data.record); setShowText((s) => !s) }}>{showText ? 'Ẩn nội dung' : 'Xem nội dung'}</button>
        {showText && <pre className="preview">{data.prompt}</pre>}
      </div>

      {data.files.length > 0 && (
        <div className="card">
          <div className="card-head"><Num n={2} done={shared} /><h2>Gửi {data.files.length} ảnh</h2></div>
          {canShare && <button className="btn primary block" onClick={() => void share()}><Icon name="share" />Chia sẻ ảnh</button>}
          <div className="thumbs">
            {data.urls.map((url, i) => (
              <a key={url} href={url} download={data.files[i].name} onClick={() => rememberExport(data.record)}>
                <img src={url} alt={`Tải ảnh ${i + 1}`} />
              </a>
            ))}
          </div>
          <p className="muted">Chạm vào ảnh để tải về máy.</p>
        </div>
      )}

      <div className="card">
        <div className="card-head"><Num n={data.files.length ? 3 : 2} /><h2>Dán vào Claude và gửi</h2></div>
        <p className="muted">Claude tự gửi kết quả về app. Sau đó quay lại đây.</p>
        <Link className="btn block" to="/receive">Nhận kết quả<Icon name="chevron" size={18} /></Link>
      </div>
      {isDemo() && (
        <button className="btn soft block" onClick={() => { rememberExport(data.record); navigate('/receive', { state: { pasted: JSON.stringify(demoPayload(data.record)) } }) }}>
          Chế độ thử: tạo kết quả giả
        </button>
      )}
    </>
  )
}
