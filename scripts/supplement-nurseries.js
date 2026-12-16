import 'dotenv/config';
import fetch from 'node-fetch';
import { readFileSync, writeFileSync } from 'fs';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

const QUERY = `
[out:json][timeout:120];
area["ISO3166-1"="US"][admin_level=2]->.usa;
node["shop"="garden_centre"](area.usa);
out body;
`;

const KNOWN_CHAINS = new Set([
  'armstrong garden centers', 'pike nurseries',
  "calloway's nursery", 'summerwinds nursery'
]);

function isChain(name) {
  return KNOWN_CHAINS.has((name || '').toLowerCase());
}

function slugify(str) {
  return (str || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

async function main() {
  console.log('Querying Overpass for independent garden centres...');

  let res;
  for (let attempt = 1; attempt <= 3; attempt++) {
    res = await fetch(OVERPASS_URL, {
      method: 'POST',
      body: `data=${encodeURIComponent(QUERY)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
    });
    if (res.ok) break;
    console.log(`Overpass attempt ${attempt} failed (${res.status}), retrying in ${attempt * 15}s...`);
    if (attempt < 3) await new Promise(r => setTimeout(r, attempt * 15000));
  }

  if (!res.ok) throw new Error(`Overpass error: ${res.status}`);
  const json = await res.json();

  const today = new Date().toISOString().slice(0, 10);

  const existing = JSON.parse(readFileSync('data/brands.json', 'utf8'));
  const existingOvertureIds = new Set(existing.map(p => p.overtureId).filter(Boolean));

  let added = 0;
  for (const el of json.elements) {
    const name = el.tags?.name || '';
    if (!name || isChain(name)) continue;

    const osmId = `osm_node_${el.id}`;
    if (existingOvertureIds.has(osmId)) continue;

    const state = el.tags?.['addr:state'] || null;
    const city = el.tags?.['addr:city'] || null;
    const suffix = String(el.id).slice(-6);

    existing.push({
      id: `brands_${slugify(state)}_${slugify(city)}_${slugify(name)}_${suffix}`,
      name,
      brand: name,
      type: 'brands',
      subtype: 'nursery',
      address: el.tags?.['addr:street']
        ? `${el.tags['addr:housenumber'] || ''} ${el.tags['addr:street']}`.trim()
        : null,
      city,
      state,
      zip: el.tags?.['addr:postcode'] || null,
      lat: el.lat,
      lng: el.lon,
      website: el.tags?.website || null,
      phone: el.tags?.phone || null,
      verified: false,
      active: true,
      flagged: false,
      flagCount: 0,
      ratingAvg: null,
      ratingCount: 0,
      overtureId: osmId,
      lastUpdated: today
    });
    added++;
  }

  writeFileSync('data/brands.json', JSON.stringify(existing, null, 2));
  console.log(`Added ${added} independent nurseries. Total: ${existing.length}`);
}

main().catch(err => { console.error(err); process.exit(1); });
