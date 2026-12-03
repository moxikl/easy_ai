// A deliberately explicit spacing assumption for the land-area analogy.
export const treesPerHectare = 400;
const continent = { name: 'Australia', km2: 7_688_287 };
const countries = [
    { name: 'Andorra', km2: 468 },
    { name: 'Luxembourg', km2: 2_586 },
    { name: 'Belgium', km2: 30_667 },
    { name: 'Germany', km2: 357_569 },
    { name: 'Argentina', km2: 2_780_085 },
];

export function forestScale(trees) {
    const hectares = trees / treesPerHectare;
    const km2 = hectares / 100;
    if (trees === 0) return { scene: 'empty', hectares, km2 };
    if (trees <= 1) return { scene: 'tree', hectares, km2 };
    if (trees <= 100) return { scene: 'grove', hectares, km2 };
    if (trees < 10_000) return { scene: 'woodland', hectares, km2 };
    if (km2 < 10) return { scene: 'forest', hectares, km2 };
    if (km2 < 100) return { scene: 'region', hectares, km2 };
    const reference = countries.find((country) => km2 <= country.km2) ?? continent;
    return { scene: reference === continent ? 'continent' : 'country', hectares, km2, reference };
}
