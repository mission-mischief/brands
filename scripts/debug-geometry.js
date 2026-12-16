import 'dotenv/config';
import { AthenaClient, StartQueryExecutionCommand, GetQueryExecutionCommand, GetQueryResultsCommand } from '@aws-sdk/client-athena';

const athena = new AthenaClient({ region: process.env.AWS_DEFAULT_REGION || 'us-east-1' });

const QUERY = `
SELECT id, names.primary AS name, to_hex(cast(geometry AS varbinary)) AS geometry
FROM overture.places
WHERE addresses[1].country = 'US'
AND brand.names.primary = 'Chase'
LIMIT 5
`;

async function waitForQuery(id) {
  while (true) {
    const { QueryExecution } = await athena.send(new GetQueryExecutionCommand({ QueryExecutionId: id }));
    const state = QueryExecution.Status.State;
    if (state === 'SUCCEEDED') return;
    if (state === 'FAILED' || state === 'CANCELLED') throw new Error(QueryExecution.Status.StateChangeReason);
    await new Promise(r => setTimeout(r, 3000));
  }
}

const { QueryExecutionId } = await athena.send(new StartQueryExecutionCommand({
  QueryString: QUERY,
  ResultConfiguration: { OutputLocation: `s3://${process.env.ATHENA_OUTPUT_BUCKET}/athena-results/` }
}));

await waitForQuery(QueryExecutionId);

const result = await athena.send(new GetQueryResultsCommand({ QueryExecutionId }));
result.ResultSet.Rows.slice(1).forEach(row => {
  const [id, name, geometry] = row.Data.map(d => d.VarCharValue);
  const buf = Buffer.from(geometry, 'binary');
  console.log({ id, name, bufLen: buf.length, hex: buf.toString('hex') });
});
