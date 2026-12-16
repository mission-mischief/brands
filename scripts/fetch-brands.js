import 'dotenv/config';
import { AthenaClient, StartQueryExecutionCommand, GetQueryExecutionCommand, GetQueryResultsCommand } from '@aws-sdk/client-athena';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { writeFileSync, mkdirSync } from 'fs';

const athena = new AthenaClient({ region: process.env.AWS_DEFAULT_REGION || 'us-east-1' });
const s3 = new S3Client({ region: process.env.AWS_DEFAULT_REGION || 'us-east-1' });

const OUTPUT_BUCKET = process.env.ATHENA_OUTPUT_BUCKET;

const BRAND_SUBTYPES = {
  'Walmart': 'big_box', 'Target': 'big_box',
  'Costco': 'big_box', "Sam's Club": 'big_box',
  'IKEA': 'home_furnishing',
  "Dick's Sporting Goods": 'sporting_goods',
  'Academy Sports + Outdoors': 'sporting_goods',
  'REI': 'sporting_goods',
  'Bass Pro Shops': 'sporting_goods',
  "Cabela's": 'sporting_goods',
  'Chase': 'bank', 'Bank of America': 'bank',
  'Wells Fargo': 'bank', 'U.S. Bank': 'bank',
  'TD Bank': 'bank', 'PNC Bank': 'bank', 'Citibank': 'bank',
  'United States Postal Service': 'post_office',
  'Armstrong Garden Centers': 'nursery',
  'Pike Nurseries': 'nursery',
  "Calloway's Nursery": 'nursery',
  'SummerWinds Nursery': 'nursery'
};

const QUERY = `
SELECT
  id,
  names.primary AS name,
  brand.names.primary AS brand,
  categories.primary AS category,
  addresses[1].freeform AS address,
  addresses[1].locality AS city,
  addresses[1].region AS state,
  addresses[1].postcode AS zip,
  to_hex(cast(geometry AS varbinary)) AS geometry,
  websites[1] AS website,
  phones[1] AS phone
FROM overture.places
WHERE addresses[1].country = 'US'
AND brand.names.primary IN (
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
`;

function slugify(str) {
  return (str || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

function buildId(row) {
  const brand = slugify(row.brand);
  const state = slugify(row.state);
  const city = slugify(row.city);
  const suffix = (row.overtureId || '').slice(-6) || Math.random().toString(36).slice(2, 8);
  return `brands_${state}_${city}_${brand}_${suffix}`;
}

async function waitForQuery(queryExecutionId) {
  while (true) {
    const { QueryExecution } = await athena.send(new GetQueryExecutionCommand({ QueryExecutionId: queryExecutionId }));
    const state = QueryExecution.Status.State;
    if (state === 'SUCCEEDED') return QueryExecution;
    if (state === 'FAILED' || state === 'CANCELLED') {
      throw new Error(`Query ${state}: ${QueryExecution.Status.StateChangeReason}`);
    }
    await new Promise(r => setTimeout(r, 3000));
  }
}

async function fetchAllResults(queryExecutionId) {
  const rows = [];
  let nextToken;
  let headers;

  do {
    const params = { QueryExecutionId: queryExecutionId, MaxResults: 1000 };
    if (nextToken) params.NextToken = nextToken;
    const result = await athena.send(new GetQueryResultsCommand(params));

    if (!headers) {
      headers = result.ResultSet.ResultSetMetadata.ColumnInfo.map(c => c.Name);
      // skip header row in first page
      result.ResultSet.Rows.slice(1).forEach(r => rows.push(r));
    } else {
      result.ResultSet.Rows.forEach(r => rows.push(r));
    }
    nextToken = result.NextToken;
  } while (nextToken);

  return { headers, rows };
}

function rowToObject(headers, row) {
  const obj = {};
  headers.forEach((h, i) => { obj[h] = row.Data[i]?.VarCharValue ?? null; });
  return obj;
}

function parsePoint(geometry) {
  if (!geometry) return null;
  try {
    const buf = Buffer.from(geometry, 'hex');
    if (buf.length < 21) return null;
    const lng = buf.readDoubleLE(5);
    const lat = buf.readDoubleLE(13);
    if (!isFinite(lng) || !isFinite(lat)) return null;
    return { lng, lat };
  } catch { return null; }
}

async function main() {
  console.log('Starting Athena query...');

  const { QueryExecutionId } = await athena.send(new StartQueryExecutionCommand({
    QueryString: QUERY,
    ResultConfiguration: { OutputLocation: `s3://${OUTPUT_BUCKET}/athena-results/` }
  }));

  console.log(`Query ID: ${QueryExecutionId}`);
  await waitForQuery(QueryExecutionId);
  console.log('Query succeeded. Fetching results...');

  const { headers, rows } = await fetchAllResults(QueryExecutionId);
  console.log(`Fetched ${rows.length} rows`);

  const today = new Date().toISOString().slice(0, 10);

  const ATM_PATTERN = /\batm\b/i;

  const places = rows
    .map(row => {
      const r = rowToObject(headers, row);
      const brand = r.brand || '';
      const name = r.name || brand;
      if (ATM_PATTERN.test(name)) return null;

      const coords = parsePoint(r.geometry);
      const state = (r.state || '').replace(/^US-/, '');

      return {
        id: buildId({ ...r, overtureId: r.id, state }),
        name,
        brand,
        type: 'brands',
        subtype: BRAND_SUBTYPES[brand] || 'other',
        address: r.address || null,
        city: r.city || null,
        state: state || null,
        zip: r.zip || null,
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        website: r.website || null,
        phone: r.phone || null,
        verified: false,
        active: true,
        flagged: false,
        flagCount: 0,
        ratingAvg: null,
        ratingCount: 0,
        overtureId: r.id || null,
        lastUpdated: today
      };
    })
    .filter(Boolean);

  mkdirSync('data', { recursive: true });
  writeFileSync('data/brands.json', JSON.stringify(places, null, 2));
  console.log(`Wrote ${places.length} places to data/brands.json`);
}

main().catch(err => { console.error(err); process.exit(1); });
