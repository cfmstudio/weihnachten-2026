// Build-time script: fetches ~30 years of daily weather for Madrid and Copenhagen from the
// Open-Meteo historical API and writes per-calendar-day climate averages to
// data/<city>-climate.json. The site only reads those static files, so Sophie's
// phone never makes a weather call.
//
//   node tools/build-weather.mjs
//
// tmax = average daily high (°C) for that calendar day
// rain = share of years where that day had at least 1 mm of rain (0..1)

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const CITIES = [
  { name: 'Madrid', file: 'madrid-climate.json', lat: 40.4165, lon: -3.7026 },
  { name: 'Copenhagen', file: 'copenhagen-climate.json', lat: 55.6761, lon: 12.5683 },
];
const START = '1995-01-01';
const END = '2024-12-31';
const RAIN_MM = 1.0;

for (const { name, file: fileName, lat: LAT, lon: LON } of CITIES) {
  const url = new URL('https://archive-api.open-meteo.com/v1/archive');
  url.search = new URLSearchParams({
    latitude: LAT,
    longitude: LON,
    start_date: START,
    end_date: END,
    daily: 'temperature_2m_max,precipitation_sum',
    timezone: 'Europe/Madrid',
  }).toString();

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo answered ${res.status}: ${await res.text()}`);
  const json = await res.json();
  const { time, temperature_2m_max: tmax, precipitation_sum: rain } = json.daily;

  const acc = new Map(); // "MM-DD" -> { t: sum, tn: count, r: rainy days, rn: count }
  time.forEach((iso, i) => {
    const md = iso.slice(5);
    if (md === '02-29') return; // keep a 365-day calendar
    const a = acc.get(md) || { t: 0, tn: 0, r: 0, rn: 0 };
    if (tmax[i] != null) { a.t += tmax[i]; a.tn++; }
    if (rain[i] != null) { a.r += rain[i] >= RAIN_MM ? 1 : 0; a.rn++; }
    acc.set(md, a);
  });

  const days = {};
  [...acc.keys()].sort().forEach((md) => {
    const a = acc.get(md);
    days[md] = {
      tmax: Math.round((a.t / a.tn) * 10) / 10,
      rain: Math.round((a.r / a.rn) * 1000) / 1000,
    };
  });

  const out = {
    source: 'Open-Meteo historical weather API (ERA5), https://open-meteo.com',
    location: { name, lat: LAT, lon: LON },
    period: `${START} – ${END}`,
    rainThresholdMm: RAIN_MM,
    generated: new Date().toISOString().slice(0, 10),
    days,
  };

  const here = path.dirname(fileURLToPath(import.meta.url));
  const file = path.join(here, '..', 'data', fileName);
  await writeFile(file, JSON.stringify(out));
  console.log(`${name}: wrote ${Object.keys(days).length} days to ${path.relative(process.cwd(), file)}`);
  const show = ['02-01', '02-15', '03-01', '03-15', '03-24'];
  show.forEach((d) => console.log(d, days[d]));
}
