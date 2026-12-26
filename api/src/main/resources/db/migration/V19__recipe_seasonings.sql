-- What goes on which ingredient: [{"foodId": "salt", "forFoodId": "turkey"}]. Both are in ingredient_food_ids too.
ALTER TABLE recipes ADD COLUMN seasonings jsonb NOT NULL DEFAULT '[]';
