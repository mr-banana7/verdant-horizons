// View-independent recipe filtering and ranking.
export function rankRecipes(recipeList, materials, search, building, sort, calculate) {
  const base = recipeList.filter((r) => !building || r.building === building);
  const label = (t) => (t + " " + String(materials.get(t) || "")).toLowerCase();

  // Material search: an exact ticker (or "TICKER Name") wins, otherwise partial matches.
  // A recipe may appear in both groups if it produces and consumes the material.
  const codes = [...new Set([...materials.keys(), ...recipeList.flatMap((r) => [...r.inputs, ...r.outputs].map((p) => p.ticker))])];
  let tickers = [];
  if (search) {
    const exact = codes.find((t) => t.toLowerCase() === search);
    tickers = exact ? [exact] : codes.filter((t) => label(t) === search);
    if (!tickers.length) tickers = codes.filter((t) => label(t).includes(search));
  }
  const makes = (r) => r.outputs.some((p) => tickers.includes(p.ticker));
  const uses = (r) => r.inputs.some((p) => tickers.includes(p.ticker));
  const text = (r) =>
    [r.building, r.name, ...[...r.inputs, ...r.outputs].map((x) => x.ticker + " " + (materials.get(x.ticker) || ""))]
      .join(" ")
      .toLowerCase();

  const metric = (r) => (sort === "margin" ? r.margin : r.perHour) ?? -Infinity;
  const sorter = (a, b) => (sort === "name" ? a.name.localeCompare(b.name) : metric(b) - metric(a));
  const build = (filter) => base.filter(filter).map((r) => calculate(r)).sort(sorter);
  const producers = build((r) => !search || makes(r));
  const consumers = search ? build((r) => uses(r)) : [];
  const other = search ? build((r) => text(r).includes(search) && !makes(r) && !uses(r)) : [];

  const unique = new Map([...producers, ...consumers, ...other].map((x) => [x.id, x]));
  const complete = [...unique.values()].filter((x) => x.complete).length;
  return { producers, consumers, other, unique, complete };
}

/** Recipes that make / use a material, best margin per hour first (for the material sheet). */
export function recipesForMaterial(ticker, recipeList, calculate) {
  const byHour = (a, b) => (b.perHour ?? -Infinity) - (a.perHour ?? -Infinity);
  const calc = (filter) => recipeList.filter((r) => r.valid && filter(r)).map((r) => calculate(r)).sort(byHour);
  return {
    producers: calc((r) => r.outputs.some((p) => p.ticker === ticker)),
    consumers: calc((r) => r.inputs.some((p) => p.ticker === ticker)),
  };
}

