import { useEffect, useRef } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { useCapture } from '../capture/CaptureProvider'
import type { Prefill } from '../capture/CaptureProvider'

/** Read what the phone's Share menu sent: from the service worker's box, or from the address. */
async function readShared(params: URLSearchParams): Promise<Prefill> {
  const fromAddress: Prefill = {
    text: [params.get('title'), params.get('text')].filter(Boolean).join('\n') || undefined,
    url: params.get('url') || undefined,
  }
  if (params.get('from') !== 'share-menu' || typeof caches === 'undefined') return fromAddress
  const box = await caches.open('mydeck-share')
  const metaReply = await box.match('/shared/meta')
  if (!metaReply) return fromAddress
  const meta = (await metaReply.json()) as { title: string; text: string; url: string; files: { key: string; name: string; type: string }[] }
  let file: File | undefined
  if (meta.files[0]) {
    const blob = await (await box.match(meta.files[0].key))?.blob()
    if (blob) file = new File([blob], meta.files[0].name || 'shared-file', { type: meta.files[0].type || blob.type })
  }
  await caches.delete('mydeck-share')
  const text = [meta.title, meta.text].filter((t) => t && t !== meta.url).join('\n')
  return { text: text || undefined, url: meta.url || undefined, file }
}

/** Landing spot for things shared from other apps: opens Capture, filled in, over the Inbox. */
export function SharePage() {
  const [params] = useSearchParams()
  const capture = useCapture()
  const navigate = useNavigate()
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    void readShared(params).then((prefill) => {
      navigate('/inbox', { replace: true })
      capture.open('note', prefill)
    })
  }, [params, capture, navigate])

  if (!params.toString()) return <Navigate to="/inbox" replace />
  return <p className="muted">Opening what you shared…</p>
}
