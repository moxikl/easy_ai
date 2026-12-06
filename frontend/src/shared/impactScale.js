const decimal = new Intl.NumberFormat('en', { maximumSignificantDigits: 3 });
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 3 });
const scientific = new Intl.NumberFormat('en', { notation: 'scientific', maximumSignificantDigits: 3 });
const exact = new Intl.NumberFormat('en', { maximumSignificantDigits: 15 });

export function number(value) {
    const size = Math.abs(value);
    if (size > 0 && size < 0.001) return scientific.format(value);
    return (size >= 1000 ? compact : decimal).format(value);
}

export const fullNumber = (value) => exact.format(value);

const energyUnits = [
    [1e12, 'TWh'],
    [1e9, 'GWh'],
    [1e6, 'MWh'],
    [1e3, 'kWh'],
    [1, 'Wh'],
    [1e-3, 'mWh'],
    [1e-6, 'µWh'],
];
const waterUnits = [
    [1e12, 'km³'],
    [1e9, 'GL'],
    [1e6, 'ML'],
    [1e3, 'm³'],
    [1, 'L'],
    [1e-3, 'mL'],
    [1e-6, 'µL'],
];
const massUnits = [
    [1e9, 'Mt'],
    [1e6, 'kt'],
    [1e3, 't'],
    [1, 'kg'],
    [1e-3, 'g'],
    [1e-6, 'mg'],
    [1e-9, 'µg'],
];

function quantity(value, units, base) {
    const [factor, label] =
        value === 0 ? [1, base] : (units.find(([factor]) => Math.abs(value) >= factor) ?? units.at(-1));
    return number(value / factor) + ' ' + label;
}

export const energy = (wh) => wh >= 0.01 && wh < 1 ? number(wh) + ' Wh' : quantity(wh, energyUnits, 'Wh');
export const water = (liters) => liters >= 0.00001 && liters < 0.001 ? number(liters * 1000) + ' mL' : quantity(liters, waterUnits, 'L');
export const carbon = (kg) => kg >= 0.00001 && kg < 0.001 ? number(kg * 1000) + ' g' : quantity(kg, massUnits, 'kg');
export const cost = (euros) =>
    '€' + (euros > 0 && euros < 0.01 ? decimal.format(euros) : number(euros));

// The first ceiling in the 1–2–5 sequence that contains the observed value.
export function scaleCeiling(value) {
    if (value <= 0) return 0;
    const power = 10 ** Math.floor(Math.log10(value));
    return [1, 2, 5, 10].map((step) => step * power).find((limit) => limit >= value);
}

// Nearest available sprite for a 250 mL glass. The numeric estimate stays exact.
export function glassSprite(liters) {
    if (liters < 0.03125) return 'water-empty';
    if (liters < 0.09375) return 'water-quarter';
    if (liters < 0.1875) return 'water-half';
    return 'water-full';
}

const waterReferences = [
    {
        id: 'reservoir',
        size: 1e11,
        words: ['reservoir', 'reservoirs'],
        basis: 'At 100 million m³ per reservoir.',
    },
    {
        id: 'pool',
        size: 2.5e6,
        words: ['swimming pool', 'swimming pools'],
        basis: 'A 50 × 25 m pool, filled to a depth of 2 m.',
    },
    { id: 'tub', size: 150, words: ['bathtub', 'bathtubs'], basis: 'At 150 L per filled bathtub.' },
    { id: 'glass', size: 0.25, words: ['drinking glass', 'drinking glasses'], basis: 'At 250 mL per glass.' },
    { id: 'spoon', size: 0.005, words: ['teaspoon', 'teaspoons'], basis: 'At 5 mL per measuring spoon.' },
];

const energyReferences = [
    {
        id: 'station',
        size: 24e9,
        words: ['day of generation', 'days of generation'],
        basis: 'A 1 GW power station running at full output.',
    },
    {
        id: 'turbine',
        size: 2e6,
        words: ['turbine-hour', 'turbine-hours'],
        basis: 'One hour of generation at a steady 2 MW.',
    },
    {
        id: 'car',
        size: 60e3,
        words: ['EV charge', 'EV charges'],
        basis: 'At 60 kWh per electric car battery.',
    },
    { id: 'phone', size: 15, words: ['phone charge', 'phone charges'], basis: 'At 15 Wh per phone battery.' },
    {
        id: 'lamp',
        size: 5,
        words: ['lamp-hour', 'lamp-hours'],
        basis: 'At a steady draw of 5 W per LED lamp.',
    },
    {
        id: 'lamp',
        size: 5 / 60,
        words: ['minute of light', 'minutes of light'],
        basis: 'At a steady draw of 5 W per LED lamp.',
    },
    {
        id: 'lamp',
        size: 5 / 3600,
        words: ['second of light', 'seconds of light'],
        basis: 'At a steady draw of 5 W per LED lamp.',
    },
];

export function comparison(value, kind) {
    const references = kind === 'water' ? waterReferences : energyReferences;
    const ref = references.find(({ size }) => value >= size) ?? references.at(-1);
    const count = value / ref.size;
    return { ...ref, count, label: ref.words[count === 1 ? 0 : 1], limit: scaleCeiling(count) };
}

export function treeTime(years) {
    const seconds = years * 365 * 86400;
    const units = [
        [365 * 86400, 'year'],
        [86400, 'day'],
        [3600, 'hour'],
        [60, 'minute'],
        [1, 'second'],
        [0.001, 'millisecond'],
    ];
    const [size, unit] =
        seconds === 0 ? [1, 'second'] : (units.find(([size]) => seconds >= size) ?? units.at(-1));
    const count = seconds / size;
    return { count, label: unit + (count === 1 ? '' : 's') };
}

export function resourceMetrics(data) {
    return [
        ['Energy', energy(data.ewk_wh)],
        ['Cooling water', water(data.water_liters)],
        ['CO₂ from electricity', carbon(data.co2_kg)],
        ['Electricity cost', cost(data.costs_euro)],
        ['Total tokens', number(data.total_tokens)],
        ['Google searches (2009 energy equivalent)', '≈ ' + number(data.searches_2009)],
    ];
}
