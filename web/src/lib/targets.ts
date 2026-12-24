import type { UserProfile } from '@/api/types'
import i18n from '@/i18n'
import type { Nutrients } from './nutrition'

export type Sex = 'male' | 'female'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very_active'
export type Goal = 'lose' | 'maintain' | 'gain'

function activity(level: ActivityLevel, factor: number) {
  return {
    factor,
    get label() {
      return i18n.t(`targets.activity.${level}`)
    },
  }
}

function goal(name: Goal, rates: number[], defaultRate: number, proteinPerKg: number) {
  return {
    rates,
    defaultRate,
    proteinPerKg,
    get label() {
      return i18n.t(`targets.goal.${name}`)
    },
  }
}

export const activityLevels: Record<ActivityLevel, { label: string; factor: number }> = {
  sedentary: activity('sedentary', 1.2),
  light: activity('light', 1.375),
  moderate: activity('moderate', 1.55),
  very_active: activity('very_active', 1.725),
}

export const goals: Record<Goal, { label: string; rates: number[]; defaultRate: number; proteinPerKg: number }> = {
  lose: goal('lose', [0.25, 0.5, 0.75, 1], 0.5, 2),
  maintain: goal('maintain', [], 0, 1.6),
  gain: goal('gain', [0.25, 0.5], 0.25, 1.6),
}

export const kcalPerKg = 7700

/** How much protein a target means for this weight, and what the goal asks for. */
export function proteinForWeight(proteinG: number, weightKg: number, goal: Goal) {
  if (!(proteinG > 0) || !(weightKg > 0)) return null
  const { proteinPerKg } = goals[goal]
  const recommendedG = Math.round(weightKg * proteinPerKg)
  return { perKg: Math.round((proteinG / weightKg) * 10) / 10, recommendedPerKg: proteinPerKg, recommendedG }
}

/** What a weight loss target never goes below, whatever the pace. */
export const minimumKcal: Record<Sex, number> = { male: 1500, female: 1200 }

export const kcalPerGram = { proteinG: 4, carbsG: 4, fatG: 9 } as const

export function gramsFromShare(percent: number, nutrient: keyof typeof kcalPerGram, kcal: number) {
  if (!(kcal > 0) || !(percent >= 0)) return null
  return Math.round((kcal * percent) / 100 / kcalPerGram[nutrient])
}

export function shareOfKcal(grams: number, nutrient: keyof typeof kcalPerGram, kcal: number) {
  if (!(kcal > 0) || !(grams >= 0)) return null
  return Math.round(((grams * kcalPerGram[nutrient]) / kcal) * 100)
}

export type Macros = Record<keyof typeof kcalPerGram, number>

/**
 * The macros as whole shares of the calories. Carbohydrates take the rounding, and a total less than 1% away from
 * the calories, which whole grams alone can cause, counts as 100%.
 */
export function macroShares(macros: Macros, kcal: number): Macros | null {
  const { proteinG, carbsG, fatG } = macros
  const total = ((proteinG * kcalPerGram.proteinG + carbsG * kcalPerGram.carbsG + fatG * kcalPerGram.fatG) / kcal) * 100
  const protein = shareOfKcal(proteinG, 'proteinG', kcal)
  const fat = shareOfKcal(fatG, 'fatG', kcal)
  if (protein == null || fat == null || shareOfKcal(carbsG, 'carbsG', kcal) == null) return null
  const roundedTotal = Math.abs(total - 100) < 1 ? 100 : Math.round(total)
  return { proteinG: protein, fatG: fat, carbsG: Math.max(0, roundedTotal - protein - fat) }
}

export type TargetInputs = {
  sex: Sex
  birthYear: number
  heightCm: number
  weightKg: number
  activityLevel: ActivityLevel
  goal: Goal
  weeklyRateKg?: number | null
}

export function basalMetabolicRate({ sex, birthYear, heightCm, weightKg }: TargetInputs, year: number) {
  const age = year - birthYear
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)
}

export function energyPlan(inputs: TargetInputs, year = new Date().getFullYear()) {
  const bmr = basalMetabolicRate(inputs, year)
  const tdee = bmr * activityLevels[inputs.activityLevel].factor
  const rate = inputs.goal === 'maintain' ? 0 : (inputs.weeklyRateKg ?? goals[inputs.goal].defaultRate)
  const dailyChange = ((rate * kcalPerKg) / 7) * (inputs.goal === 'lose' ? -1 : 1)
  const wanted = tdee + dailyChange
  // A small, sedentary person can need less than the minimum just to stay the same.
  const minimum = Math.min(minimumKcal[inputs.sex], tdee)
  const target = Math.max(wanted, minimum)
  return {
    bmr,
    tdee,
    rate,
    dailyChange,
    kcal: Math.round(target / 10) * 10,
    minimum,
    limitedByMinimum: wanted < minimum,
    belowBmr: target < bmr,
    actualRate: weeklyChange(target, tdee),
  }
}

/** Kilograms a week, in either direction, when eating `kcal` a day. */
function weeklyChange(kcal: number, tdee: number) {
  return (Math.abs(kcal - tdee) * 7) / kcalPerKg
}

export function computeTargets(inputs: TargetInputs, year = new Date().getFullYear()): Nutrients {
  const { kcal } = energyPlan(inputs, year)
  // Per kilogram, a heavy person on a low target would get more calories from protein and fat than the whole day has.
  const proteinG = Math.round(Math.min(inputs.weightKg * goals[inputs.goal].proteinPerKg, (kcal * 0.4) / kcalPerGram.proteinG))
  const fatG = Math.round(Math.min(inputs.weightKg * 0.8, (kcal * 0.35) / kcalPerGram.fatG))
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4))
  const fiberG = Math.round((kcal / 1000) * 14)
  return { kcal, proteinG, carbsG, fatG, fiberG, sodiumMg: 2000 }
}

export type Target = Partial<Nutrients> & { kcal: number }

export function targetFromProfile(profile: UserProfile | undefined): Target | null {
  if (!profile?.targetKcal) return null
  return {
    kcal: profile.targetKcal,
    proteinG: profile.targetProteinG ?? undefined,
    carbsG: profile.targetCarbsG ?? undefined,
    fatG: profile.targetFatG ?? undefined,
    fiberG: profile.targetFiberG ?? undefined,
    sodiumMg: profile.targetSodiumMg ?? undefined,
  }
}

export function maintenanceKcal(profile: UserProfile, weightKg: number) {
  const { sex, birthYear, heightCm, activityLevel } = profile
  if (!sex || !birthYear || !heightCm || !activityLevel) return null
  return energyPlan({ sex: sex as Sex, birthYear, heightCm, weightKg, activityLevel: activityLevel as ActivityLevel, goal: 'maintain' }).tdee
}

/** The pace the saved calorie target really gives, in the direction of the goal; the chosen one without a target. */
export function plannedWeeklyRate(profile: UserProfile) {
  const maintenance = profile.weightKg ? maintenanceKcal(profile, profile.weightKg) : null
  if (maintenance == null || !profile.targetKcal) return profile.weeklyRateKg ?? 0
  const towardsGoal = profile.goal === 'lose' ? profile.targetKcal < maintenance : profile.targetKcal > maintenance
  return towardsGoal ? weeklyChange(profile.targetKcal, maintenance) : 0
}

export function projectedWeight(weightKg: number, dayKcal: number, maintenance: number, days = 28) {
  return weightKg + ((dayKcal - maintenance) * days) / kcalPerKg
}

export function targetsForWeight(profile: UserProfile, weightKg: number): Nutrients | null {
  const { sex, birthYear, heightCm, activityLevel, goal, weeklyRateKg } = profile
  if (!sex || !birthYear || !heightCm || !activityLevel || !goal) return null
  return computeTargets({ sex: sex as Sex, birthYear, heightCm, weightKg, activityLevel: activityLevel as ActivityLevel, goal: goal as Goal, weeklyRateKg })
}
