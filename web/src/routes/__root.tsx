import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Toaster } from '@/components/ui/sonner'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
})

function Root() {
  return (
    <>
      <Outlet />
      <UpdatePrompt />
      <Toaster position="top-center" richColors />
    </>
  )
}

const hour = 60 * 60 * 1000

/** The browser looks for a new version only when the page loads, so an app left open would never hear of one. */
function keepLooking(registration: ServiceWorkerRegistration) {
  function look() {
    if (document.visibilityState === 'visible' && navigator.onLine) registration.update().catch(() => {}) // the next look may work
  }
  document.addEventListener('visibilitychange', look)
  window.addEventListener('focus', look)
  setInterval(look, hour)
}

function UpdatePrompt() {
  const { t } = useTranslation()
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({ onRegisteredSW: (_url, registration) => registration && keepLooking(registration) })

  useEffect(() => {
    if (!needRefresh) return
    toast(t('common.newVersion'), {
      duration: Infinity,
      action: { label: t('common.update'), onClick: () => void updateServiceWorker(true) },
    })
  }, [needRefresh, updateServiceWorker, t])

  return null
}
