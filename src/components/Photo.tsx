import { useEffect, useState } from 'react'
import { getPhoto } from '../storage/db'

export function Photo({ id }: { id: string }) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    let object = ''
    let alive = true
    void getPhoto(id).then((p) => {
      if (p && alive) setUrl((object = URL.createObjectURL(p.blob)))
    })
    return () => { alive = false; if (object) URL.revokeObjectURL(object) }
  }, [id])
  return url ? <img className="photo" src={url} alt="Ảnh món ăn" /> : null
}
