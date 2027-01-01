import {
  Amphora,
  Apple,
  Bean,
  Beef,
  BottleWine,
  Candy,
  Carrot,
  Cherry,
  createLucideIcon,
  Croissant,
  CupSoda,
  Drumstick,
  Egg,
  Fish,
  Ham,
  LeafyGreen,
  Milk,
  Nut,
  Utensils,
  Wheat,
  type LucideIcon,
} from 'lucide-react'
import type { Food } from '@/api/types'
import { Photo } from '@/components/app/photo'
import { isCategoryCode, type CategoryCode } from '@/lib/categories'
import { cn } from '@/lib/utils'

/** Lucide has no cheese. */
const Cheese = createLucideIcon('cheese', [
  ['path', { d: 'M3 11 16 4a5 5 0 0 1 5 5v2', key: 'top' }],
  ['path', { d: 'M3 11h18v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z', key: 'side' }],
  ['circle', { cx: '9', cy: '15.5', r: '1.5', key: 'hole-1' }],
  ['circle', { cx: '16', cy: '15', r: '1', key: 'hole-2' }],
])

const icons: Record<CategoryCode, LucideIcon> = {
  vegetables: LeafyGreen,
  starchy_vegetables: Carrot,
  fruits: Apple,
  berries: Cherry,
  poultry: Drumstick,
  red_meat: Beef,
  cured_meats: Ham,
  fish_seafood: Fish,
  eggs: Egg,
  dairy: Milk,
  cheese: Cheese,
  grains_pasta: Wheat,
  bread_bakery: Croissant,
  legumes: Bean,
  nuts_seeds: Nut,
  oils_fats: Amphora,
  sauces_condiments: BottleWine,
  sweets: Candy,
  drinks: CupSoda,
  ready_meals: Utensils,
}

/** The food's photo, or the icon of its category when there is none or it can't load. */
export function FoodPhoto({ food, className }: { food: Pick<Food, 'photoId' | 'category'>; className?: string }) {
  const Icon = isCategoryCode(food.category) ? icons[food.category] : Utensils
  return <Photo id={food.photoId} zoomable className={cn('shrink-0', className)} fallback={<Icon aria-hidden className="size-1/2" strokeWidth={1.75} />} />
}
