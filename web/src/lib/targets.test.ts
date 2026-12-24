import { describe, expect, it } from 'vitest'
import type { UserProfile } from '@/api/types'
import { basalMetabolicRate, computeTargets, energyPlan, gramsFromShare, macroShares, plannedWeeklyRate, projectedWeight, proteinForWeight, shareOfKcal } from './targets'

describe('computeTargets', () => {
  const inputs = { sex: 'male', birthYear: 1996, heightCm: 180, weightKg: 85, activityLevel: 'moderate', goal: 'lose' } as const

  it('uses Mifflin-St Jeor for the basal metabolic rate', () => {
    expect(basalMetabolicRate(inputs, 2026)).toBe(10 * 85 + 6.25 * 180 - 5 * 30 + 5)
  })

  it('takes the calories of the weekly rate out of the daily need', () => {
    const bmr = 10 * 85 + 6.25 * 180 - 5 * 30 + 5
    expect(computeTargets({ ...inputs, weeklyRateKg: 0.5 }, 2026).kcal).toBe(Math.round((bmr * 1.55 - 550) / 10) * 10)
  })

  it('goes below the basal metabolic rate when the pace asks for it, and says so', () => {
    const heavy = { ...inputs, weightKg: 100, activityLevel: 'light' } as const
    expect(energyPlan({ ...heavy, weeklyRateKg: 0.5 }, 2026)).toMatchObject({ kcal: 2170, belowBmr: false })
    expect(energyPlan({ ...heavy, weeklyRateKg: 0.75 }, 2026)).toMatchObject({ kcal: 1900, belowBmr: true, limitedByMinimum: false })
    expect(energyPlan({ ...heavy, weeklyRateKg: 1 }, 2026)).toMatchObject({ kcal: 1620, belowBmr: true, limitedByMinimum: false })
  })

  it('never goes below 1500 kcal for men and 1200 for women, and tells the pace that is left', () => {
    const man = energyPlan({ ...inputs, activityLevel: 'sedentary', weeklyRateKg: 1 }, 2026)
    expect(man).toMatchObject({ kcal: 1500, limitedByMinimum: true })
    expect(man.actualRate).toBeCloseTo(((1830 * 1.2 - 1500) * 7) / 7700)

    const woman = energyPlan({ ...inputs, sex: 'female', weightKg: 60, heightCm: 165, activityLevel: 'sedentary', weeklyRateKg: 1 }, 2026)
    expect(woman).toMatchObject({ kcal: 1200, limitedByMinimum: true })
  })

  it('does not raise the target above what someone small needs to stay the same', () => {
    const plan = energyPlan({ ...inputs, sex: 'female', birthYear: 1956, weightKg: 45, heightCm: 150, activityLevel: 'sedentary', weeklyRateKg: 0.5 }, 2026)
    expect(plan.tdee).toBeLessThan(1200)
    expect(plan.kcal).toBe(Math.round(plan.tdee / 10) * 10)
    expect(plan.actualRate).toBe(0)
  })

  it('leaves room for carbohydrates when a heavy person gets a low target', () => {
    const t = computeTargets({ ...inputs, weightKg: 140, activityLevel: 'sedentary', weeklyRateKg: 1 }, 2026)
    expect(t.carbsG).toBeGreaterThan(100)
    expect(t.proteinG * 4 + t.fatG * 9 + t.carbsG * 4).toBeCloseTo(t.kcal, -1)
  })

  it('adds calories when gaining and keeps them when maintaining', () => {
    const bmr = 10 * 85 + 6.25 * 180 - 5 * 30 + 5
    expect(computeTargets({ ...inputs, goal: 'gain', weeklyRateKg: 0.25 }, 2026).kcal).toBe(Math.round((bmr * 1.55 + 275) / 10) * 10)
    expect(computeTargets({ ...inputs, goal: 'maintain' }, 2026).kcal).toBe(Math.round((bmr * 1.55) / 10) * 10)
  })

  it('splits the calories into protein, fat and the rest as carbohydrates', () => {
    const t = computeTargets(inputs, 2026)
    expect(t.proteinG).toBe(170)
    expect(t.fatG).toBe(68)
    expect(t.proteinG * 4 + t.fatG * 9 + t.carbsG * 4).toBeCloseTo(t.kcal, -1)
    expect(t.fiberG).toBe(Math.round((t.kcal / 1000) * 14))
  })

  it('uses -161 for women', () => {
    const female = { ...inputs, sex: 'female' } as const
    expect(basalMetabolicRate(female, 2026)).toBe(basalMetabolicRate(inputs, 2026) - 166)
  })
})

describe('proteinForWeight', () => {
  it('tells the grams per kilogram and what the goal asks for', () => {
    expect(proteinForWeight(162, 100, 'lose')).toEqual({ perKg: 1.6, recommendedPerKg: 2, recommendedG: 200 })
    expect(proteinForWeight(160, 100, 'maintain')).toEqual({ perKg: 1.6, recommendedPerKg: 1.6, recommendedG: 160 })
  })

  it('needs both the protein and the weight', () => {
    expect(proteinForWeight(Number.NaN, 100, 'lose')).toBeNull()
    expect(proteinForWeight(150, 0, 'lose')).toBeNull()
  })
})

describe('plannedWeeklyRate', () => {
  const maintenance = (10 * 100 + 6.25 * 180 - 5 * (new Date().getFullYear() - 1996) + 5) * 1.375
  const profile = { sex: 'male', birthYear: 1996, heightCm: 180, weightKg: 100, activityLevel: 'light', goal: 'lose', weeklyRateKg: 1 } as UserProfile

  it('follows the saved calories, not the chosen pace', () => {
    expect(plannedWeeklyRate({ ...profile, targetKcal: maintenance - 550 })).toBeCloseTo(0.5)
  })

  it('is zero when the calories do not lead to the goal', () => {
    expect(plannedWeeklyRate({ ...profile, targetKcal: maintenance + 200 })).toBe(0)
    expect(plannedWeeklyRate({ ...profile, goal: 'gain', targetKcal: maintenance - 200 })).toBe(0)
  })

  it('is the chosen pace without a calorie target', () => {
    expect(plannedWeeklyRate({ ...profile, targetKcal: null })).toBe(1)
  })
})

describe('projectedWeight', () => {
  it('moves the weight by the daily difference over 4 weeks', () => {
    expect(projectedWeight(80, 1800, 2570)).toBeCloseTo(77.2)
    expect(projectedWeight(80, 2570, 2570)).toBe(80)
    expect(projectedWeight(80, 2845, 2570)).toBeCloseTo(81)
  })
})

describe('shareOfKcal', () => {
  it('turns grams into a share of the calories', () => {
    expect(shareOfKcal(170, 'proteinG', 2010)).toBe(34)
    expect(shareOfKcal(180, 'carbsG', 2010)).toBe(36)
    expect(shareOfKcal(68, 'fatG', 2010)).toBe(30)
  })

  it('has no share without calories or grams', () => {
    expect(shareOfKcal(170, 'proteinG', 0)).toBeNull()
    expect(shareOfKcal(Number.NaN, 'proteinG', 2010)).toBeNull()
  })
})

describe('macroShares', () => {
  const sum = (m: ReturnType<typeof macroShares>) => m && m.proteinG + m.carbsG + m.fatG

  it('adds up to 100% for any calculated target, despite the rounding', () => {
    for (let weightKg = 45; weightKg <= 150; weightKg++) {
      for (const weeklyRateKg of [0.25, 0.5, 0.75, 1]) {
        const t = computeTargets({ sex: 'female', birthYear: 1990, heightCm: 165, weightKg, activityLevel: 'light', goal: 'lose', weeklyRateKg }, 2026)
        expect(sum(macroShares(t, t.kcal))).toBe(100)
      }
    }
  })

  it('gives back the percentages the grams came from', () => {
    const [proteinG, carbsG, fatG] = [gramsFromShare(33, 'proteinG', 1500)!, gramsFromShare(34, 'carbsG', 1500)!, gramsFromShare(33, 'fatG', 1500)!]
    expect(macroShares({ proteinG, carbsG, fatG }, 1500)).toEqual({ proteinG: 33, carbsG: 34, fatG: 33 })
  })

  it('shows what is missing or too much', () => {
    expect(sum(macroShares({ proteinG: 166, carbsG: 190, fatG: 42 }, 1900))).toBe(95)
    expect(sum(macroShares({ proteinG: 200, carbsG: 119, fatG: 74 }, 1900))).toBe(102)
  })

  it('needs all three', () => {
    expect(macroShares({ proteinG: 166, carbsG: Number.NaN, fatG: 42 }, 1900)).toBeNull()
  })
})

describe('gramsFromShare', () => {
  it('turns a share of the calories back into grams', () => {
    expect(gramsFromShare(34, 'proteinG', 2010)).toBe(171)
    expect(gramsFromShare(30, 'fatG', 2010)).toBe(67)
    expect(gramsFromShare(30, 'fatG', 0)).toBeNull()
  })
})
