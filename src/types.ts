export type InputMode = 'photo' | 'text';

export type BudgetLevel = 'Hemat' | 'Normal';

export type SpiceLevel = 'Tidak' | 'Sedang' | 'Pedas';

export interface RecipePreferences {
  budget: BudgetLevel;
  spiceLevel: SpiceLevel;
  restrictions: string;
}

export interface Recipe {
  id: string;
  name: string;
  cookTime: string;
  estimatedCost: string;
  servings: string;
  ingredients: string[];
  steps: string[];
  shortNote?: string;
}

export interface GenerateRecipesRequest {
  ingredientsText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  budget: BudgetLevel;
  spiceLevel: SpiceLevel;
  restrictions: string;
}

export interface GenerateRecipesResponse {
  detectedIngredients: string[];
  recipes: Recipe[];
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ModifyRecipeRequest {
  recipe: Recipe;
  instruction: string;
  preferences: RecipePreferences;
  history?: ChatTurn[];
}

export interface ModifyRecipeResponse {
  reply: string;
  updatedRecipe: Recipe;
}
