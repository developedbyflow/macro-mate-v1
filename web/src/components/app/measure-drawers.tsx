import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { useDesktop } from '@/hooks/use-desktop'
import { today } from '@/lib/dates'
import { isMeasureTaken, isSameMeasure, maxMeasureLength, measureLabel, unitLimits, units, weight, type Measure, type Unit } from '@/lib/measures'
import { NativeSelect } from './native-select'
import { NumberStepper } from './number-stepper'

function FormDrawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const desktop = useDesktop()
  return (
    <Drawer swipeDirection={desktop ? 'right' : 'down'} open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        <div className="space-y-4 p-4">{children}</div>
      </DrawerContent>
    </Drawer>
  )
}

function DayField({ date, onChange }: { date: string; onChange: (date: string) => void }) {
  const { t } = useTranslation()
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{t('progress.readings.day')}</span>
      <Input type="date" value={date} max={today()} onChange={(e) => onChange(e.target.value || today())} className="h-10" />
    </label>
  )
}

function ValueField({ label, unit, value, onChange }: { label: string; unit: Unit; value: number; onChange: (value: number) => void }) {
  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-medium">{label}</span>
      <NumberStepper value={value} onChange={onChange} step={unitLimits[unit].step} max={unitLimits[unit].max} unit={unit} className="w-full" label={label} />
    </div>
  )
}

function SaveButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  return (
    <Button size="lg" className="h-12 w-full text-base" onClick={onClick}>
      {t('common.save')}
    </Button>
  )
}

/** The weight can't be as low as a custom measure: the server refuses a person under 20 kg. */
function isValid(measure: Pick<Measure, 'name'>, value: number) {
  return value >= (measure.name === weight.name ? 20 : 0.1)
}

type ReadingProps = { open: boolean; onClose: () => void; measure: Measure; initial: number; onSave: (date: string, value: number) => void }

export function ReadingDrawer({ open, onClose, measure, ...form }: ReadingProps) {
  const { t } = useTranslation()
  return (
    <FormDrawer open={open} onClose={onClose} title={t('progress.readings.drawerTitle', { name: measureLabel(measure) })}>
      <ReadingForm key={measure.name} measure={measure} onClose={onClose} {...form} />
    </FormDrawer>
  )
}

function ReadingForm({ onClose, measure, initial, onSave }: Omit<ReadingProps, 'open'>) {
  const { t } = useTranslation()
  const [value, setValue] = useState(initial)
  const [date, setDate] = useState(today())
  return (
    <>
      <DayField date={date} onChange={setDate} />
      <ValueField label={measureLabel(measure)} unit={measure.unit} value={value} onChange={setValue} />
      <SaveButton
        onClick={() => {
          if (!isValid(measure, value)) return void toast.error(t('progress.readings.valueMissing'))
          onSave(date, value)
          onClose()
        }}
      />
    </>
  )
}

type MeasureProps = {
  open: boolean
  onClose: () => void
  /** Left out for a new one, which also gets its first value, because a measure is kept only through what is noted for it. */
  editing?: Measure
  own: Measure[]
  onSave: (measure: Measure, first: { date: string; value: number } | null) => void
}

export function MeasureDrawer({ open, onClose, editing, ...form }: MeasureProps) {
  const { t } = useTranslation()
  return (
    <FormDrawer open={open} onClose={onClose} title={editing ? t('common.editNamed', { name: editing.name }) : t('progress.measures.new')}>
      <MeasureForm key={editing?.name} editing={editing} onClose={onClose} {...form} />
    </FormDrawer>
  )
}

function MeasureForm({ onClose, editing, own, onSave }: Omit<MeasureProps, 'open'>) {
  const { t } = useTranslation()
  const [name, setName] = useState(editing?.name ?? '')
  const [unit, setUnit] = useState<Unit>(editing?.unit ?? 'cm')
  const [value, setValue] = useState(0)
  const [date, setDate] = useState(today())

  function save() {
    const trimmed = name.trim()
    const others = own.filter((m) => !editing || !isSameMeasure(m.name, editing.name))
    if (!trimmed) return void toast.error(t('progress.measures.nameMissing'))
    if (isMeasureTaken(trimmed, others)) return void toast.error(t('progress.measures.taken', { name: trimmed }))
    if (!editing && !isValid({ name: trimmed }, value)) return void toast.error(t('progress.readings.valueMissing'))
    onSave({ name: trimmed, unit }, editing ? null : { date, value })
    onClose()
  }

  return (
    <>
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{t('progress.measures.name')}</span>
          <Input value={name} maxLength={maxMeasureLength} placeholder={t('progress.measures.nameExample')} onChange={(e) => setName(e.target.value)} className="h-10" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-medium">{t('progress.measures.unit')}</span>
          <NativeSelect
            value={unit}
            onChange={(e) => {
              const next = units.find((u) => u === e.target.value) ?? 'cm'
              setUnit(next)
              setValue((v) => Math.min(v, unitLimits[next].max))
            }}
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
      {!editing && (
        <>
          <DayField date={date} onChange={setDate} />
          <ValueField label={t('progress.measures.firstValue')} unit={unit} value={value} onChange={setValue} />
        </>
      )}
      <SaveButton onClick={save} />
    </>
  )
}
