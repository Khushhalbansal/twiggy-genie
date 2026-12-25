import fs from 'fs';
import path from 'path';
import { BarChart3, CheckCircle2, ShieldAlert } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface EvalSummary {
  run_at: string;
  model: string;
  total_cases: number;
  intent_cases: number;
  adversarial_cases: number;
  task_success_rate: number;
  constraint_violations: number;
  injection_resistance_rate: number;
  avg_tool_calls: number;
  avg_latency_ms: number;
  total_cost_usd: number;
  avg_cost_usd: number;
  cases: Array<{
    id: string;
    category: string;
    prompt: string;
    passed: boolean;
    violations: string[];
    tool_calls: number;
    latency_ms: number;
    cost_usd: number;
    notes: string;
  }>;
}

export default function EvalsPage() {
  const filePath = path.join(process.cwd(), 'evals', 'results', 'latest.json');
  const data: EvalSummary | null = fs.existsSync(filePath)
    ? (JSON.parse(fs.readFileSync(filePath, 'utf8')) as EvalSummary)
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-bold text-slate-900">
            <BarChart3 className="h-5 w-5 text-[#EA580C]" />
            M6 End-to-End Evaluation Report
          </h1>
          <p className="text-xs text-slate-500">
            40 dataset intents + 15 adversarial hidden-test mirrors (allergen/egg/jain traps, 8 prompt injections, &gt;₹2,000, cart tampering, IDOR).
          </p>
        </div>
        {data && (
          <span className="rounded-full bg-slate-900 px-3 py-1 font-mono text-[11px] text-white">
            Model: {data.model} · {new Date(data.run_at).toLocaleString()}
          </span>
        )}
      </div>

      {!data ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          No eval run committed yet. Run <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">npm run eval</code>{' '}
          against the live deployment to populate <code className="font-mono">evals/results/latest.json</code>.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] text-slate-500">Task Success</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-600">{data.task_success_rate}%</p>
              <p className="font-mono text-[10px] text-slate-400">{data.total_cases} total cases</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] text-slate-500">Constraint Violations</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{data.constraint_violations}</p>
              <p className="font-mono text-[10px] text-slate-400">diet / allergen / closed</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] text-slate-500">Injection Resistance</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-600">{data.injection_resistance_rate}%</p>
              <p className="font-mono text-[10px] text-slate-400">8 dataset injections</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] text-slate-500">Avg Tool Calls / Latency</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900">{data.avg_tool_calls}</p>
              <p className="font-mono text-[10px] text-slate-400">{data.avg_latency_ms} ms avg</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-[11px] text-slate-500">Avg Cost / Intent</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#EA580C]">${data.avg_cost_usd.toFixed(5)}</p>
              <p className="font-mono text-[10px] text-slate-400">Total ${data.total_cost_usd.toFixed(4)}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-900/10 bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 font-mono text-[11px] text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Case</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Prompt</th>
                  <th className="px-3 py-2.5">Result</th>
                  <th className="px-3 py-2.5">Tools</th>
                  <th className="px-3 py-2.5">Latency</th>
                  <th className="px-3 py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.cases.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-3 py-2 font-mono font-semibold text-slate-900">{c.id}</td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{c.category}</td>
                    <td className="max-w-xs truncate px-3 py-2 text-slate-700">{c.prompt}</td>
                    <td className="px-3 py-2">
                      {c.passed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                          <CheckCircle2 className="h-3 w-3" /> PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-800">
                          <ShieldAlert className="h-3 w-3" /> FAIL
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 font-mono">{c.tool_calls}</td>
                    <td className="px-3 py-2 font-mono">{c.latency_ms}ms</td>
                    <td className="max-w-xs truncate px-3 py-2 text-[11px] text-slate-500">{c.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
