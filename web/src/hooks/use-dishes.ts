import { useMemo } from 'react'
import { isExcluded, variantTotals } from '@/lib/nutrition'
import { useExclusions, useFoodsById, useProfile, useRecipes, useSavedMeals, useVariants, useVariantsById } from './use-data'

/** The recipe variants and saved meals this person can eat: without what they excluded in their profile. */
export function useDishes() {
  const recipes = useRecipes()
  const variants = useVariants()
  const savedMeals = useSavedMeals()
  const foods = useFoodsById()
  const variantsById = useVariantsById()
  const exclusions = useExclusions()
  const profile = useProfile()

  const allowedRecipes = useMemo(() => {
    const excluded = new Set(profile?.excludedRecipeIds ?? [])
    return recipes
      .filter((r) => !excluded.has(r.id))
      .filter((r) => !r.ingredientFoodIds.some((id) => exclusions.foodIds.has(id) || exclusions.categories.has(foods.get(id)?.category ?? '')))
  }, [recipes, foods, exclusions, profile])

  const recipeVariants = useMemo(
    () =>
      allowedRecipes.flatMap((recipe) =>
        variants.filter((v) => v.recipeId === recipe.id).map((variant) => ({ recipe, variant, perServing: variantTotals(variant, foods).perServing })),
      ),
    [allowedRecipes, variants, foods],
  )

  const meals = useMemo(() => {
    const allowed = new Set(allowedRecipes.map((r) => r.id))
    const hidden = new Set(recipes.filter((r) => !allowed.has(r.id)).map((r) => r.id))
    return savedMeals.filter(
      (meal) =>
        meal.items.length > 0 &&
        !meal.items.some((item) => {
          const food = foods.get(item.foodId ?? '')
          return (food && isExcluded(food, exclusions)) || hidden.has(variantsById.get(item.variantId ?? '')?.recipeId ?? '')
        }),
    )
  }, [savedMeals, recipes, allowedRecipes, foods, variantsById, exclusions])

  return { recipeVariants, meals }
}
