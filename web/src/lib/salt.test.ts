import { expect, it } from 'vitest'
import { saltFromSodium, sodiumFromSalt } from './salt'

it('turns the salt on a label into sodium', () => {
  expect(sodiumFromSalt('0,8')).toBe('320')
  expect(sodiumFromSalt('16.9')).toBe('6760')
  expect(sodiumFromSalt('0,01')).toBe('4')
  expect(sodiumFromSalt('')).toBe('')
})

it('takes salt over 100 as milligrams', () => {
  expect(sodiumFromSalt('1900')).toBe('760')
  expect(sodiumFromSalt('2500')).toBe('1000')
  expect(sodiumFromSalt('100')).toBe('40000')
})

it('shows how much salt a sodium value means', () => {
  expect(saltFromSodium('320')).toBe('0.8')
  expect(saltFromSodium('75')).toBe('0.19')
  expect(saltFromSodium('')).toBe('')
})
