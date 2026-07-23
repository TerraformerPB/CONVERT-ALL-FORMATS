/**
 * Unit Converter Module
 * Length, Mass, Temperature, Data Storage, Speed, Time
 */

const RATES = {
  length: {
    m: 1,
    km: 1000,
    cm: 0.01,
    mm: 0.001,
    mi: 1609.344,
    yd: 0.9144,
    ft: 0.3048,
    in: 0.0254
  },
  mass: {
    kg: 1,
    g: 0.001,
    mg: 0.000001,
    t: 1000,
    lb: 0.45359237,
    oz: 0.028349523125
  },
  storage: {
    B: 1,
    KB: 1024,
    MB: 1024 ** 2,
    GB: 1024 ** 3,
    TB: 1024 ** 4
  },
  speed: {
    'm/s': 1,
    'km/h': 0.277778,
    'mph': 0.44704,
    'knots': 0.514444
  },
  time: {
    s: 1,
    min: 60,
    h: 3600,
    d: 86400,
    wk: 604800,
    yr: 31536000
  }
};

export function convertUnit(val, category, fromUnit, toUnit) {
  val = parseFloat(val);
  if (isNaN(val)) return '';

  if (category === 'temperature') {
    return convertTemperature(val, fromUnit, toUnit);
  }

  const categoryRates = RATES[category];
  if (!categoryRates || !categoryRates[fromUnit] || !categoryRates[toUnit]) {
    throw new Error('Ungültige Einheit oder Kategorie.');
  }

  // Convert to base unit then to target unit
  const baseValue = val * categoryRates[fromUnit];
  const result = baseValue / categoryRates[toUnit];

  return Number.isInteger(result) ? result.toString() : result.toFixed(6).replace(/\.?0+$/, '');
}

function convertTemperature(val, from, to) {
  if (from === to) return val.toString();
  
  // 1. To Celsius
  let celsius = val;
  if (from === 'F') celsius = (val - 32) * (5 / 9);
  else if (from === 'K') celsius = val - 273.15;

  // 2. From Celsius to Target
  let result = celsius;
  if (to === 'F') result = celsius * (9 / 5) + 32;
  else if (to === 'K') result = celsius + 273.15;

  return result.toFixed(2).replace(/\.?0+$/, '');
}

export function getUnitsForCategory(category) {
  if (category === 'temperature') return ['C', 'F', 'K'];
  return Object.keys(RATES[category] || {});
}
