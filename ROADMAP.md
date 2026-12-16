# missionmischief-brands — Repo Roadmap & Handoff Notes

## What This Repo Is

Brand location data for Mission Mischief — everything else.
The brands that don't fit cleanly into a single mission category
but are too good to leave out.
Walmart at 2AM is its own biome. IKEA is a maze with meatballs.
Costco has free samples and a crowd. Banks are the most serious place
to do something ridiculous. This repo covers all of it.
Pulls from Overture Maps Places via AWS Athena. Serves via GitHub Pages.

Fetch URL:
```
https://mission-mischief.github.io/missionmischief-brands/data/brands.json
```

---

## Brands Covered

| Category | Brands | Why |
|---|---|---|
| Big Box | Walmart, Target, Costco, Sam's Club | High foot traffic, diverse crowd, chaos goldmine |
| Home Improvement | IKEA | The maze. The meatballs. The existential dread. |
| Sporting Goods | Dick's Sporting Goods, Academy Sports, REI, Bass Pro Shops, Cabela's | Outdoor missions, equipment chaos |
| Bank | Chase, Bank of America, Wells Fargo, US Bank, TD Bank, PNC, Citibank | Most serious place to do something unhinged |
| Post Office | USPS | Send something ridiculous to someone |
| Nursery | Armstrong Garden Centers, Pike Nurseries, Calloway's Nursery, SummerWinds Nursery | Plant missions |

---

## Missions That Use This Data

Existing missions:
- M13 — Smoke Pot: Find small potted plant, act like smoking joint (nursery)
- M14 — Bought Pot: Buy the plant (nursery)

New missions unlocked by this data:
- Walmart 2AM mission — go at 2AM, find the most confusing item,
  take a photo with it like it's a trophy
- Costco mission — eat every free sample in one loop, rate each one
  out loud to whoever is nearby
- IKEA mission — get intentionally lost, ask 3 different employees
  for directions to the exit, follow none of them
- REI mission — ask an employee to help you prepare for an expedition
  to somewhere that doesn't exist
- Bank mission — ask the teller to help you open an account
  for your imaginary business
- Post office mission — mail something to yourself with the most
  dramatic return address possible

Confession templates:
```
#iwenttowalmartattwoaminthemorningat[LOCATION]andfoundmyspiritanimal
#iateeveryfreesampleat[LOCATION]andratedeachoutaloudtoastrangerlikeafoodcritic
#igotintentionallylostintheikeat[LOCATION]andasked3employeesfordirections
#iaskedanemployeeat[LOCATION]tohelpmeprepareforan expeditiontonowhere
#iaskedthebanktelleratachase[LOCATION]toopenanaccountformyimaginarybusiness
```

---

## Data Source

Overture Maps Places Dataset — same Athena setup as missionmischief-coffee.
See missionmischief-coffee ROADMAP.md for full Athena setup instructions.

**Note on nurseries:**
Independent garden centers are better covered by Overpass than Overture.
The brands listed here are regional chains. Supplement with:
```
node["shop"="garden_centre"](area.usa);
```

---

## Repo Structure

```
missionmischief-brands/
├── data/
│   └── brands.json
├── scripts/
│   ├── fetch-brands.js
│   └── supplement-nurseries.js   # Overpass supplement for independent nurseries
├── .github/
│   └── workflows/
│       └── refresh.yml
└── ROADMAP.md
```

---

## The Athena Query

```sql
SELECT
  id,
  names.primary AS name,
  brand.name AS brand,
  categories.primary AS category,
  addresses.list[1].element.freeform AS address,
  addresses.list[1].element.locality AS city,
  addresses.list[1].element.region AS state,
  addresses.list[1].element.postcode AS zip,
  ST_X(ST_GeomFromBinary(geometry)) AS lng,
  ST_Y(ST_GeomFromBinary(geometry)) AS lat,
  websites.list[1].element AS website,
  phones.list[1].element AS phone
FROM overture.release__2025_01_22.place
WHERE addresses.list[1].element.country = 'US'
AND brand.name IN (
  'Walmart','Target','Costco','Sam''s Club',
  'IKEA',
  'Dick''s Sporting Goods','Academy Sports + Outdoors',
  'REI','Bass Pro Shops','Cabela''s',
  'Chase','Bank of America','Wells Fargo',
  'U.S. Bank','TD Bank','PNC Bank','Citibank',
  'United States Postal Service',
  'Armstrong Garden Centers','Pike Nurseries',
  'Calloway''s Nursery','SummerWinds Nursery'
)
```

---

## Brand → Subtype Mapping

```js
const BRAND_SUBTYPES = {
  'Walmart': 'big_box', 'Target': 'big_box',
  'Costco': 'big_box', 'Sam\'s Club': 'big_box',
  'IKEA': 'home_furnishing',
  'Dick\'s Sporting Goods': 'sporting_goods',
  'Academy Sports + Outdoors': 'sporting_goods',
  'REI': 'sporting_goods',
  'Bass Pro Shops': 'sporting_goods',
  'Cabela\'s': 'sporting_goods',
  'Chase': 'bank', 'Bank of America': 'bank',
  'Wells Fargo': 'bank', 'U.S. Bank': 'bank',
  'TD Bank': 'bank', 'PNC Bank': 'bank', 'Citibank': 'bank',
  'United States Postal Service': 'post_office',
  'Armstrong Garden Centers': 'nursery',
  'Pike Nurseries': 'nursery',
  'Calloway\'s Nursery': 'nursery',
  'SummerWinds Nursery': 'nursery'
};
```

---

## Output Schema

```json
{
  "id": "brands_ca_riverside_walmart_001",
  "name": "Walmart Supercenter",
  "brand": "Walmart",
  "type": "brands",
  "subtype": "big_box",
  "address": "7260 Indiana Ave",
  "city": "Riverside",
  "state": "CA",
  "zip": "92504",
  "lat": 33.9921,
  "lng": -117.3698,
  "website": "https://www.walmart.com",
  "phone": "(951) 555-0166",
  "verified": false,
  "active": true,
  "flagged": false,
  "flagCount": 0,
  "ratingAvg": null,
  "ratingCount": 0,
  "overtureId": "08f2a100...",
  "lastUpdated": "2025-01-01"
}
```

---

## GitHub Action — .github/workflows/refresh.yml

```yaml
name: Refresh Brands Data

on:
  schedule:
    - cron: '0 8 1 */3 *'   # Quarterly — offset 6hrs from coffee repo
  workflow_dispatch:

jobs:
  refresh:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - name: Install dependencies
        run: npm install
      - name: Fetch brand locations from Overture
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          AWS_DEFAULT_REGION: us-east-1
          ATHENA_OUTPUT_BUCKET: ${{ secrets.ATHENA_OUTPUT_BUCKET }}
        run: node scripts/fetch-brands.js
      - name: Supplement nurseries from Overpass
        run: node scripts/supplement-nurseries.js
      - name: Commit updated data
        run: |
          git config user.name "github-actions[bot]"
          git config user.email "github-actions[bot]@users.noreply.github.com"
          git add data/brands.json
          git diff --staged --quiet || git commit -m "chore: refresh brands data $(date -u +%Y-%m-%d)"
          git push
```

---

## package.json

```json
{
  "name": "missionmischief-brands",
  "version": "1.0.0",
  "type": "module",
  "scripts": { "fetch": "node scripts/fetch-brands.js" },
  "dependencies": {
    "@aws-sdk/client-athena": "^3.0.0",
    "@aws-sdk/client-s3": "^3.0.0",
    "node-fetch": "^3.3.2"
  }
}
```

---

## First Run Checklist

- [ ] Athena connection already set up (shared from coffee repo)
- [ ] Create repo under mission-mischief org
- [ ] Enable GitHub Pages + `.nojekyll` + `_config.yml`
- [ ] `npm install` + `npm run fetch` locally
- [ ] Run supplement-nurseries.js for independent garden centers
- [ ] Commit and push `data/brands.json`
- [ ] Add GitHub Action
- [ ] Confirm live at GitHub Pages URL

---

## Status
- [ ] Repo created
- [ ] Initial data seeded
- [ ] Nursery supplement run
- [ ] GitHub Action running
- [ ] GitHub Pages live
