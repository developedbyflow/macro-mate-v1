import { useLiveQuery } from 'dexie-react-hooks'
import { Camera, ImageOff, Loader2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import { db } from '@/db/database'
import { usePhotoZoom, type PhotoZoom } from '@/hooks/use-photo-zoom'
import { storePhoto } from '@/lib/photos'
import { cn } from '@/lib/utils'

function usePhotoUrl(id: string | null | undefined) {
  const local = useLiveQuery(async () => (id ? ((await db.photos.get(id)) ?? null) : null), [id], 'loading' as const)
  const objectUrl = useMemo(() => (local && local !== 'loading' ? URL.createObjectURL(local.blob) : null), [local])

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [objectUrl])

  if (!id || local === 'loading') return null
  return objectUrl ?? `/api/photos/${id}`
}

type PhotoProps = {
  id: string | null | undefined
  className?: string
  fallback?: ReactNode
  /** Larger while the mouse is over it or a finger is held on it. */
  zoomable?: boolean
}

export function Photo({ id, className, fallback, zoomable }: PhotoProps) {
  const url = usePhotoUrl(id)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const { zoom, handlers } = usePhotoZoom()

  if (!url || failedUrl === url) {
    return (
      <div className={cn('flex items-center justify-center bg-muted text-muted-foreground', className)}>
        {fallback ?? <ImageOff className="size-5 opacity-50" />}
      </div>
    )
  }
  return (
    <>
      <img
        src={url}
        alt=""
        className={cn('object-cover', zoomable && 'select-none [-webkit-touch-callout:none]', className)}
        onError={() => setFailedUrl(url)}
        loading="lazy"
        draggable={!zoomable}
        {...(zoomable && handlers)}
      />
      {zoom && createPortal(<LargePhoto url={url} zoom={zoom} />, document.body)}
    </>
  )
}

const gap = 12

/** Next to the photo, on the side with room. */
function placeBeside(photo: DOMRect) {
  const size = Math.min(320, window.innerWidth - 2 * gap, window.innerHeight - 2 * gap)
  const right = photo.right + gap
  const left = right + size + gap <= window.innerWidth ? right : Math.max(gap, photo.left - gap - size)
  const top = Math.min(Math.max(gap, photo.top + photo.height / 2 - size / 2), window.innerHeight - gap - size)
  return { left, top, width: size, height: size }
}

function LargePhoto({ url, zoom }: { url: string; zoom: PhotoZoom }) {
  const image = 'animate-in rounded-2xl bg-white object-contain shadow-2xl duration-150 fade-in-0 zoom-in-90 motion-reduce:animate-none'
  if (zoom.anchor) return <img src={url} alt="" className={cn('pointer-events-none fixed z-[70] border', image)} style={placeBeside(zoom.anchor)} />
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-6">
      <img src={url} alt="" className={cn('aspect-square w-full max-w-md', image)} />
    </div>
  )
}

type PhotoInputProps = {
  value: string | null
  onChange: (id: string | null) => void
  label?: string
  /** Only a camera button until there is a photo, for a row in a list. */
  small?: boolean
}

export function PhotoInput({ value, onChange, label, small }: PhotoInputProps) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function pick(file: File | undefined) {
    if (!file) return
    setBusy(true)
    try {
      onChange(await storePhoto(file))
    } catch {
      toast.error(t('common.photoReadFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cn('shrink-0', !small ? 'size-28 lg:size-36' : value ? 'size-16' : 'size-9')}>
      {value ? (
        <div className="relative size-full overflow-hidden rounded-xl">
          <Photo id={value} zoomable className="size-full bg-white object-contain" />
          <button
            type="button"
            className={cn('absolute flex items-center justify-center rounded-full bg-black/60 text-white', small ? 'top-0.5 right-0.5 size-6' : 'top-2 right-2 size-8')}
            aria-label={t('common.removePhoto')}
            onClick={() => onChange(null)}
          >
            <X className="size-4" />
          </button>
        </div>
      ) : small ? (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          aria-label={label ?? t('common.addPhoto')}
          title={label ?? t('common.addPhoto')}
          className="flex size-full items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:bg-muted disabled:opacity-50"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : <Camera className="size-5" />}
        </button>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="flex size-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border bg-muted/40 p-2 text-xs text-muted-foreground transition-colors active:bg-muted"
        >
          <Camera className="size-6" />
          {busy ? t('common.processing') : (label ?? t('common.addPhoto'))}
        </button>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  )
}
