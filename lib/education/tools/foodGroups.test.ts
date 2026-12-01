import { describe, expect, it } from 'vitest';
import {
  EATWELL_FUNCTIONS,
  FAMILIAR_MEALS,
  exploreFamiliarMeal,
} from './foodGroups';

describe('foodGroups', () => {
  it('covers all five NHS Eatwell qualitative food functions and culturally varied UK meals', () => {
    expect(EATWELL_FUNCTIONS).toHaveLength(5);
    expect(FAMILIAR_MEALS.length).toBeGreaterThanOrEqual(6);

    const mealText = JSON.stringify(FAMILIAR_MEALS).toLowerCase();
    expect(mealText).toContain('frozen');
    expect(mealText).toContain('tinned');
    expect(mealText).toContain('oats');
    expect(mealText).toContain('lentil');
    expect(mealText).toContain('jollof');
  });

  it('tracks additive food-group functions without removing base functions or assigning scores', () => {
    const base = exploreFamiliarMeal('porridge-frozen-berries', []);
    expect(base.baseGroupSet.has('starchy')).toBe(true);
    expect(base.baseGroupSet.has('fruit-veg')).toBe(true);
    expect(base.baseGroupSet.has('dairy-alt')).toBe(true);
    expect(base.addedGroupSet.size).toBe(0);
    expect(base.otherMealGroups).toEqual(['protein', 'unsaturated-oils']);

    const withSeeds = exploreFamiliarMeal('porridge-frozen-berries', ['porridge-seeds']);
    expect(withSeeds.addedGroupSet.has('protein')).toBe(true);
    expect(withSeeds.addedGroupSet.has('unsaturated-oils')).toBe(true);
    expect(withSeeds.presentGroups).toHaveLength(5);
    expect(withSeeds.otherMealGroups).toHaveLength(0);
    expect(withSeeds.acrossTheDayNote).toContain('across the day and week');
  });

  it('ignores unknown addition IDs cleanly and falls back safely for unknown meal IDs', () => {
    const fallback = exploreFamiliarMeal('non-existent-meal', ['unknown-id']);
    expect(fallback.meal.id).toBe(FAMILIAR_MEALS[0].id);
    expect(fallback.selectedAdditions).toHaveLength(0);
  });

  it('contains zero calories, macro/gram counters, diet scores, whole-food percentage targets, or weight-loss framing', () => {
    const serialized = JSON.stringify({
      EATWELL_FUNCTIONS,
      FAMILIAR_MEALS,
    }).toLowerCase();

    expect(serialized).not.toContain('calorie');
    expect(serialized).not.toContain('kcal');
    expect(serialized).not.toContain('grams');
    expect(serialized).not.toContain('weight loss');
    expect(serialized).not.toContain('lose weight');
    expect(serialized).not.toContain('bad food');
    expect(serialized).not.toContain('good food');
    expect(serialized).not.toContain('score');
    expect(serialized).not.toMatch(/\d+%/);
  });
});
