import type { components } from './schema'

type Schemas = components['schemas']

export type Food = Schemas['FoodRow']
export type Portion = Schemas['FoodRowPortion']
export type Recipe = Schemas['RecipeRow']
export type RecipeVariant = Omit<Schemas['RecipeVariantRow'], 'ingredients'> & { ingredients: VariantIngredient[] }
export type RecipeTag = Schemas['RecipeTagRow']
/** One the phone saved before the seasonings existed has no `forFoodId`. */
export type VariantIngredient = Omit<Schemas['RecipeVariantRowIngredient'], 'forFoodId'> & { forFoodId?: string | null }
export type MealPlan = Schemas['MealPlanRow']
export type Meal = Schemas['MealPlanRowMeal']
export type SavedMeal = Schemas['SavedMealRow']
export type MealItem = Schemas['MealPlanRowItem']
export type ShoppingList = Schemas['ShoppingListRow']
export type ShoppingListPlan = Schemas['ShoppingListRowListPlan']
export type DayPlan = Schemas['DayPlanRow']
export type JournalEntry = Schemas['JournalEntryRow']
export type UserProfile = Schemas['UserProfileRow']
export type WeightEntry = Schemas['WeightEntryRow']
export type Measurement = Schemas['MeasurementRow']
export type PantryItem = Schemas['PantryItemRow']
export type KitchenInfo = Schemas['KitchenInfo']
export type InviteCreated = Schemas['InviteCreated']
export type InviteInfo = Schemas['InviteInfo']
export type LeaveResult = Schemas['LeaveResult']
export type SyncUser = Schemas['SyncPullResponseMember']
export type SyncPullResponse = Schemas['SyncPullResponse']
export type SyncPushResponse = Schemas['SyncPushResponse']
export type MeResponse = Schemas['MeResponse']
export type BarcodeProduct = Schemas['BarcodeProduct']
export type NutritionValues = Schemas['NutritionValues']
export type FoodEnrichRequest = Schemas['FoodEnrichRequest']
export type FoodEnrichResponse = Schemas['FoodEnrichResponse']
export type AdjustGramsRequest = Schemas['AdjustGramsRequest']
export type AdjustedGrams = Schemas['AdjustedGrams']
export type FoodNames = Schemas['FoodNames']
export type PortionNames = Schemas['PortionNames']
export type FoodCategoryRequest = Schemas['FoodCategoryRequest']
export type FoodCategorySuggestion = Schemas['FoodCategorySuggestion']
export type MealScanResult = Schemas['MealScanResult']
export type RecipeGenerateRequest = Schemas['RecipeGenerateRequest']
export type RecipeDraft = Schemas['RecipeDraft']
export type RecipeTagsRequest = Schemas['RecipeTagsRequest']
export type RecipeTagsSuggestion = Schemas['RecipeTagsSuggestion']
export type AiStatus = Schemas['AiStatus']
export type AdminUser = Schemas['AdminUser']
export type FoodDemand = Schemas['FoodDemand']
export type OpenReport = Schemas['OpenReport']

export type SyncRow = Food | Recipe | RecipeVariant | MealPlan | ShoppingList | DayPlan | JournalEntry | UserProfile | WeightEntry | Measurement | PantryItem | SavedMeal | RecipeTag

export type TableName =
  | 'foods'
  | 'recipes'
  | 'recipeVariants'
  | 'recipeTags'
  | 'mealPlans'
  | 'savedMeals'
  | 'shoppingLists'
  | 'pantryItems'
  | 'dayPlans'
  | 'journalEntries'
  | 'userProfiles'
  | 'weightEntries'
  | 'measurements'

export type RowOf<T extends TableName> = {
  foods: Food
  recipes: Recipe
  recipeVariants: RecipeVariant
  recipeTags: RecipeTag
  mealPlans: MealPlan
  savedMeals: SavedMeal
  shoppingLists: ShoppingList
  pantryItems: PantryItem
  dayPlans: DayPlan
  journalEntries: JournalEntry
  userProfiles: UserProfile
  weightEntries: WeightEntry
  measurements: Measurement
}[T]
