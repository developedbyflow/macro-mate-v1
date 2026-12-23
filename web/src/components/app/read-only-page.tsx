import { useTranslation } from 'react-i18next'
import { PageHeader } from './page-header'

/** Shown instead of a screen that only changes the kitchen, when a reader opens it by its address. */
export function ReadOnlyPage({ title }: { title: string }) {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={title} back />
      <p className="p-8 text-center text-sm text-muted-foreground">{t('profile.kitchen.readerNote')}</p>
    </>
  )
}
