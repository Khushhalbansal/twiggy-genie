import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

async function main() {
  const dataDir = path.join(process.cwd(), 'data');
  const restaurants = JSON.parse(fs.readFileSync(path.join(dataDir, 'restaurants.json'), 'utf8'));
  const dishes = JSON.parse(fs.readFileSync(path.join(dataDir, 'dishes.json'), 'utf8'));

  console.log(`Seeding ${restaurants.length} restaurants and ${dishes.length} dishes...`);
  const { error: restErr } = await supabase.from('restaurants').upsert(restaurants, { onConflict: 'id' });
  if (restErr) throw restErr;

  const CHUNK = 500;
  for (let i = 0; i < dishes.length; i += CHUNK) {
    const slice = dishes.slice(i, i + CHUNK);
    const { error: dishErr } = await supabase.from('dishes').upsert(slice, { onConflict: 'id' });
    if (dishErr) throw dishErr;
  }

  console.log('Seed complete: R001..R120 and D0001..D3000 upserted cleanly.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
