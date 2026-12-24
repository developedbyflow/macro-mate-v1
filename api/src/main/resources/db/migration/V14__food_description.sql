-- What is in the food, like "chicken, fries, garlic sauce" for a shaorma. People read it, and the AI estimates the values from it.
ALTER TABLE foods ADD COLUMN description text;
