# missionmischief-brands

Location data for Mission Mischief — the brands that don't fit neatly into one category
but are too good to leave out. Big box stores, home improvement, sporting goods, banks,
post offices, and nurseries. Walmart at 2AM is its own biome. This repo covers all of it.

Serves a single JSON file via GitHub Pages, consumed by the Mission Mischief game client.

## Fetch URL

```
https://mission-mischief.github.io/missionmischief-brands/data/brands.json
```

## Brands Covered

- Big box — Walmart, Target, Costco, Sam's Club
- Home furnishing — IKEA
- Sporting goods — Dick's Sporting Goods, Academy Sports, REI, Bass Pro Shops, Cabela's
- Banks — Chase, Bank of America, Wells Fargo, U.S. Bank, TD Bank, PNC, Citibank
- Post office — USPS
- Nurseries — Armstrong Garden Centers, Pike Nurseries, Calloway's Nursery, SummerWinds Nursery, and independent garden centers

## Data Sources

**[Overture Maps](https://overturemaps.org/)** — Places dataset, release 2026-11-18.0.
Queried via AWS Athena against the public S3 bucket `s3://overturemaps-us-west-2`.
Overture data is licensed under [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/).

**[OpenStreetMap via Overpass API](https://overpass-api.de/)** — Independent garden centers
supplemented using the `shop=garden_centre` tag filtered to the United States.
OpenStreetMap data is © OpenStreetMap contributors, licensed under [ODbL](https://opendatacommons.org/licenses/odbl/).

## License

MIT © 2026 Loyal9 LLC

This license covers the code in this repository. Data from Overture Maps and OpenStreetMap
is subject to their respective licenses listed above.
