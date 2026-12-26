import { ExternalLink, Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useOnline } from '@/hooks/use-online'
import { cn } from '@/lib/utils'
import { playerOf, siteOf } from '@/lib/video'

/** The clip of a recipe, played here when its site allows it. */
export function RecipeVideo({ link }: { link: string }) {
  const { t } = useTranslation()
  const online = useOnline()
  const player = playerOf(link)
  const site = siteOf(link)

  if (!player) {
    return (
      <Button variant="outline" className="h-11 w-full" nativeButton={false} render={<a href={link} target="_blank" rel="noreferrer" />}>
        <Play className="size-4" /> {t('recipes.detail.watchOn', { site })}
      </Button>
    )
  }
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">{t('recipes.detail.video')}</h2>
        <a href={link} target="_blank" rel="noreferrer" className="-my-1 flex items-center gap-1 rounded-md py-1 text-xs font-medium text-primary">
          <ExternalLink className="size-3.5" /> {t('recipes.detail.openOn', { site })}
        </a>
      </div>
      {online ? (
        <iframe
          src={player.src}
          title={t('recipes.detail.video')}
          loading="lazy"
          // It may run and open its site in a new tab, but never take this page somewhere else, ask for a login or download.
          sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox"
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          // YouTube plays only when it knows which site shows it.
          referrerPolicy="strict-origin-when-cross-origin"
          className={cn('w-full rounded-xl border-0 bg-black', player.tall ? 'mx-auto aspect-[9/16] max-w-80' : 'aspect-video')}
        />
      ) : (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{t('recipes.detail.videoOffline')}</p>
      )}
    </section>
  )
}
