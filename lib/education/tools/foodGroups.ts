export type EatwellFunctionId =
  | 'fruit-veg'
  | 'starchy'
  | 'protein'
  | 'dairy-alt'
  | 'unsaturated-oils';

export type EatwellFunctionInfo = {
  id: EatwellFunctionId;
  label: string;
  roleSummary: string;
  ukEverydayExamples: string;
};

export const EATWELL_FUNCTIONS: readonly EatwellFunctionInfo[] = [
  {
    id: 'fruit-veg',
    label: 'Fruit & vegetables',
    roleSummary: 'Provides fibre, vitamins, and minerals — fresh, frozen, or tinned all count.',
    ukEverydayExamples: 'Frozen peas, frozen berries, tinned tomatoes, spinach, onions, carrots, bananas.',
  },
  {
    id: 'starchy',
    label: 'Starchy staples',
    roleSummary: 'Steady everyday energy; higher-fibre wholegrain or skin-on choices add extra fibre.',
    ukEverydayExamples: 'Oats, jacket potatoes with skins, brown or white rice, wholemeal bread, pasta, noodles.',
  },
  {
    id: 'protein',
    label: 'Beans, pulses, fish, eggs, meat & other proteins',
    roleSummary: 'Supports muscle and tissue maintenance; pulses and tinned fish are budget-friendly staples.',
    ukEverydayExamples: 'Tinned baked beans, red lentils, chickpeas, black-eyed peas, tinned sardines, eggs, tofu.',
  },
  {
    id: 'dairy-alt',
    label: 'Dairy & fortified alternatives',
    roleSummary: 'Contributes calcium and protein; easily fits across breakfast, drinks, or snacks.',
    ukEverydayExamples: 'Milk, plain yoghurt, calcium-fortified soya or oat drinks, grated cheese.',
  },
  {
    id: 'unsaturated-oils',
    label: 'Small amounts of unsaturated oils & spreads',
    roleSummary: 'Carries fat-soluble vitamins and adds flavour when cooking or dressing meals.',
    ukEverydayExamples: 'Rapeseed oil, olive oil, sunflower oil, or unsaturated vegetable spreads.',
  },
] as const;

export type OptionalMealAddition = {
  id: string;
  label: string;
  addsGroups: readonly EatwellFunctionId[];
  practicalTip: string;
};

export type FamiliarMeal = {
  id: string;
  name: string;
  everydayContext: string;
  ingredientsSummary: string;
  baseGroups: readonly EatwellFunctionId[];
  baseNote: string;
  optionalAdditions: readonly OptionalMealAddition[];
};

export const FAMILIAR_MEALS: readonly FamiliarMeal[] = [
  {
    id: 'porridge-frozen-berries',
    name: 'Porridge with frozen berries & milk (or fortified soya/oat drink)',
    everydayContext: 'Low-cost everyday breakfast',
    ingredientsSummary: 'Rolled oats, milk or calcium-fortified plant drink, frozen berries.',
    baseGroups: ['starchy', 'fruit-veg', 'dairy-alt'],
    baseNote:
      'Already brings together wholegrain oats, freezer fruit, and a dairy or fortified calcium source in one quick bowl.',
    optionalAdditions: [
      {
        id: 'porridge-seeds',
        label: 'Sprinkle of peanut butter, ground flaxseed, or chopped nuts',
        addsGroups: ['protein', 'unsaturated-oils'],
        practicalTip: 'Adds extra protein and unsaturated fats if suitable for allergies.',
      },
      {
        id: 'porridge-yoghurt',
        label: 'Spoonful of plain yoghurt on top',
        addsGroups: ['dairy-alt', 'protein'],
        practicalTip: 'Handy if you make porridge with water and want extra creaminess.',
      },
      {
        id: 'porridge-banana',
        label: 'Sliced banana or tinned peaches (in juice)',
        addsGroups: ['fruit-veg'],
        practicalTip: 'A budget-friendly way to vary fruit without fresh produce going off.',
      },
    ],
  },
  {
    id: 'jacket-potato-beans',
    name: 'Baked potato with tinned baked beans',
    everydayContext: 'Classic UK store-cupboard lunch or supper',
    ingredientsSummary: 'Jacket potato (skin on), reduced-sugar-and-salt or standard tinned baked beans.',
    baseGroups: ['starchy', 'protein', 'fruit-veg'],
    baseNote:
      'Eating the potato skin adds fibre, and tinned pulses contribute both protein and a portion of vegetables in UK Eatwell guidance.',
    optionalAdditions: [
      {
        id: 'potato-veg',
        label: 'Side of frozen sweetcorn, peas, or salad leaves',
        addsGroups: ['fruit-veg'],
        practicalTip: 'Frozen sweetcorn or peas microwave in minutes alongside the beans.',
      },
      {
        id: 'potato-spread',
        label: 'Small dab of unsaturated spread or olive oil drizzle',
        addsGroups: ['unsaturated-oils'],
        practicalTip: 'Simple flavour addition using whatever everyday oil or spread you keep.',
      },
      {
        id: 'potato-cheese',
        label: 'Grated cheese or fortified plant alternative on top',
        addsGroups: ['dairy-alt'],
        practicalTip: 'Adds a calcium source if you do not have dairy elsewhere in the day.',
      },
    ],
  },
  {
    id: 'red-lentil-dahl-rice',
    name: 'Red lentil dahl with rice',
    everydayContext: 'South Asian store-cupboard staple across the UK',
    ingredientsSummary: 'Red lentils, onions, spices, tinned tomatoes, rapeseed or sunflower oil, cooked rice.',
    baseGroups: ['protein', 'starchy', 'fruit-veg', 'unsaturated-oils'],
    baseNote:
      'Combines plant protein and fibre from lentils, energy from rice, a tomato-and-onion base, and cooking oil — and freezes well in batches.',
    optionalAdditions: [
      {
        id: 'dahl-spinach',
        label: 'Handful of frozen spinach stirred in for the last 3 minutes',
        addsGroups: ['fruit-veg'],
        practicalTip: 'Frozen spinach pellets require no chopping and keep for months.',
      },
      {
        id: 'dahl-yoghurt',
        label: 'Spoonful of plain yoghurt or raita on the side',
        addsGroups: ['dairy-alt'],
        practicalTip: 'Cools spice while adding a dairy or fortified alternative.',
      },
      {
        id: 'dahl-brown-rice',
        label: 'Use half brown rice or serve with wholemeal chapatti when convenient',
        addsGroups: ['starchy'],
        practicalTip: 'An optional higher-fibre starchy variation if you enjoy the texture.',
      },
    ],
  },
  {
    id: 'jollof-rice-black-eyed-peas',
    name: 'Jollof rice with tinned tomato base & black-eyed peas',
    everydayContext: 'West African everyday favourite',
    ingredientsSummary: 'Long-grain or parboiled rice, tinned tomatoes, peppers, onions, spices, vegetable oil, tinned black-eyed peas.',
    baseGroups: ['starchy', 'fruit-veg', 'protein', 'unsaturated-oils'],
    baseNote:
      'Brings together starchy rice, a rich vegetable tomato-pepper base, pulses for protein and fibre, and cooking oil in one pot.',
    optionalAdditions: [
      {
        id: 'jollof-greens',
        label: 'Side of steamed cabbage, frozen green beans, or fried plantain & salad',
        addsGroups: ['fruit-veg'],
        practicalTip: 'Adds extra colour and crunch using whatever vegetables are affordable.',
      },
      {
        id: 'jollof-egg-fish',
        label: 'Boiled egg or tinned mackerel alongside',
        addsGroups: ['protein'],
        practicalTip: 'Optional extra protein if cooking for a busier day.',
      },
    ],
  },
  {
    id: 'sardines-wholemeal-toast',
    name: 'Tinned sardines or mackerel on wholemeal toast',
    everydayContext: '5-minute budget pantry meal',
    ingredientsSummary: 'Wholemeal bread, tinned sardines or mackerel (in tomato sauce or oil).',
    baseGroups: ['starchy', 'protein', 'unsaturated-oils'],
    baseNote:
      'Oily tinned fish is inexpensive, stores well, and pairs easily with higher-fibre wholemeal toast.',
    optionalAdditions: [
      {
        id: 'sardines-tomatoes',
        label: 'Handful of cherry tomatoes, cucumber, or frozen peas warmed on the side',
        addsGroups: ['fruit-veg'],
        practicalTip: 'Quick way to add vegetables without extra hob space.',
      },
      {
        id: 'sardines-drink',
        label: 'Cup of tea with milk or a glass of fortified oat/soya drink',
        addsGroups: ['dairy-alt'],
        practicalTip: 'A simple reminder that drinks and sides also contribute across the day.',
      },
    ],
  },
  {
    id: 'noodle-stirfry-frozen-veg',
    name: 'Stir-fried noodles with frozen mixed veg & egg or tofu',
    everydayContext: 'Fast weeknight freezer-to-pan meal',
    ingredientsSummary: 'Noodles, frozen stir-fry veg mix, egg or tofu, rapeseed or sesame oil.',
    baseGroups: ['starchy', 'fruit-veg', 'protein', 'unsaturated-oils'],
    baseNote:
      'Uses freezer vegetables with zero prep waste alongside quick noodles and a flexible protein option.',
    optionalAdditions: [
      {
        id: 'stirfry-edamame',
        label: 'Extra frozen peas, edamame, or tinned sweetcorn',
        addsGroups: ['fruit-veg', 'protein'],
        practicalTip: 'Easy to toss straight from the freezer into the pan.',
      },
      {
        id: 'stirfry-wholewheat',
        label: 'Try wholewheat noodles or brown rice when stocked',
        addsGroups: ['starchy'],
        practicalTip: 'Adds extra fibre while keeping the same familiar flavours.',
      },
    ],
  },
  {
    id: 'tomato-chickpea-pasta',
    name: 'Pasta with tinned tomato sauce & chickpeas',
    everydayContext: 'Budget store-cupboard staple',
    ingredientsSummary: 'Dried pasta (white or wholewheat), tinned chopped tomatoes, tinned chickpeas, garlic, olive or rapeseed oil.',
    baseGroups: ['starchy', 'fruit-veg', 'protein', 'unsaturated-oils'],
    baseNote:
      'Built entirely from long-life cupboard staples, giving carbohydrates, pulses, vegetables, and unsaturated oil.',
    optionalAdditions: [
      {
        id: 'pasta-veg',
        label: 'Stir in frozen peas, broccoli, or sweetcorn during the last 3 minutes of boiling',
        addsGroups: ['fruit-veg'],
        practicalTip: 'Cooks in the same pot as the pasta so there is no extra washing up.',
      },
      {
        id: 'pasta-cheese',
        label: 'Light sprinkle of grated cheese or fortified nutritional yeast',
        addsGroups: ['dairy-alt'],
        practicalTip: 'Optional savoury topping for calcium or B vitamins.',
      },
    ],
  },
] as const;

export type MealExplorationResult = {
  meal: FamiliarMeal;
  baseGroupSet: ReadonlySet<EatwellFunctionId>;
  addedGroupSet: ReadonlySet<EatwellFunctionId>;
  presentGroups: readonly EatwellFunctionId[];
  otherMealGroups: readonly EatwellFunctionId[];
  selectedAdditions: readonly OptionalMealAddition[];
  acrossTheDayNote: string;
};

export function exploreFamiliarMeal(
  mealId: string,
  selectedAdditionIds: readonly string[],
): MealExplorationResult {
  const meal = FAMILIAR_MEALS.find((item) => item.id === mealId) ?? FAMILIAR_MEALS[0];
  const validAdditionSet = new Set(selectedAdditionIds);
  const selectedAdditions = meal.optionalAdditions.filter((addition) =>
    validAdditionSet.has(addition.id),
  );

  const baseGroupSet = new Set<EatwellFunctionId>(meal.baseGroups);
  const addedGroupSet = new Set<EatwellFunctionId>();

  for (const addition of selectedAdditions) {
    for (const group of addition.addsGroups) {
      if (!baseGroupSet.has(group)) {
        addedGroupSet.add(group);
      }
    }
  }

  const allPresent = new Set<EatwellFunctionId>([...baseGroupSet, ...addedGroupSet]);
  const presentGroups = EATWELL_FUNCTIONS.map((item) => item.id).filter((id) =>
    allPresent.has(id),
  );
  const otherMealGroups = EATWELL_FUNCTIONS.map((item) => item.id).filter(
    (id) => !allPresent.has(id),
  );

  const acrossTheDayNote =
    otherMealGroups.length === 0
      ? 'This combination touches each of the five Eatwell food-group functions. Remember there is no need to include every group at every meal — variety works across the day and week.'
      : 'You do not need every food group in every single meal. Any functions not in this dish can easily appear in another meal, drink, or snack across your day or week.';

  return {
    meal,
    baseGroupSet,
    addedGroupSet,
    presentGroups,
    otherMealGroups,
    selectedAdditions,
    acrossTheDayNote,
  };
}
