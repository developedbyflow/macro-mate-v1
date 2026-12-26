/** The address as the browser opens it, "" for none, or null when it isn't a web page. */
export function videoLink(text: string) {
  const typed = text.trim()
  if (!typed) return ''
  const url = parse(/^[a-z][a-z\d+.-]*:/i.test(typed) ? typed : `https://${typed}`)
  const isPage = url && (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.')
  return isPage && url.href.length <= 500 ? url.href : null
}

function parse(link: string) {
  try {
    return new URL(link)
  } catch {
    return null
  }
}

/** "youtube.com", for the link that opens the clip there. */
export function siteOf(link: string) {
  return parse(link)?.hostname.replace(/^(www|m)\./, '') ?? link
}

export function isOnDrive(link: string) {
  return siteOf(link) === 'drive.google.com'
}

/** The player to show inside the app. {@code tall}: filmed for the phone. */
export type Player = { src: string; tall: boolean }

/** Null when the site has no player we know, and then the app only links to it. */
export function playerOf(link: string): Player | null {
  const url = parse(link)
  if (!url) return null
  const path = url.pathname
  switch (siteOf(link)) {
    case 'youtube.com':
    case 'music.youtube.com':
    case 'youtube-nocookie.com': {
      const inPath = /^\/(shorts|live|embed)\/([\w-]+)/.exec(path)
      return youtube(inPath?.[2] ?? url.searchParams.get('v'), url, inPath?.[1] === 'shorts')
    }
    case 'youtu.be':
      return youtube(path.slice(1).split('/')[0], url, false)
    case 'drive.google.com': {
      const id = /\/file\/(?:u\/\d+\/)?d\/([\w-]+)/.exec(path)?.[1] ?? url.searchParams.get('id')
      if (!isId(id) || path.includes('/folders/')) return null
      // Older files don't open without it.
      const key = url.searchParams.get('resourcekey')
      return { src: `https://drive.google.com/file/d/${id}/preview${key ? `?resourcekey=${encodeURIComponent(key)}` : ''}`, tall: false }
    }
    case 'tiktok.com': {
      const id = /\/video\/(\d+)/.exec(path)?.[1]
      return id ? { src: `https://www.tiktok.com/player/v1/${id}`, tall: true } : null
    }
    case 'instagram.com': {
      const id = /\/(?:reels?|p|tv)\/([\w-]+)/.exec(path)?.[1]
      return id ? { src: `https://www.instagram.com/p/${id}/embed/`, tall: true } : null
    }
    default:
      return null
  }
}

function isId(id: string | null | undefined): id is string {
  return !!id && /^[\w-]+$/.test(id)
}

function youtube(id: string | null | undefined, url: URL, tall: boolean): Player | null {
  if (!isId(id)) return null
  const start = seconds(url.searchParams.get('t') ?? url.searchParams.get('start'))
  return { src: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0${start ? `&start=${start}` : ''}`, tall }
}

/** "90", "90s" or "1m30s". */
function seconds(time: string | null) {
  const [, h, m, s] = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time ?? '') ?? []
  return Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0)
}
