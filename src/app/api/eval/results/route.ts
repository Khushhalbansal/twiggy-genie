import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const filePath = path.join(process.cwd(), 'evals', 'results', 'latest.json');
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ available: false, results: null });
  }
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return NextResponse.json({ available: true, results: raw });
}
