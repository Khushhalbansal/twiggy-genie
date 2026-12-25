import type { Metadata } from 'next';
import { Anton, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import './globals.css';
import { NavHeader } from '@/components/NavHeader';
import { ZineMarquee } from '@/components/ZineMarquee';

const anton = Anton({ weight: '400', variable: '--font-anton', subsets: ['latin'] });
const jakarta = Plus_Jakarta_Sans({ variable: '--font-jakarta', subsets: ['latin'] });
const jetbrains = JetBrains_Mono({ variable: '--font-jetbrains', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Twiggy Genie AI · Speak to Eat',
  description:
    'The AI food-ordering revolution: order in English or Hinglish over Streamable HTTP MCP with code-enforced diet, allergen, budget, and prompt-injection guardrails.',
};

const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const clerkEnabled = Boolean(clerkKey && !clerkKey.includes('pk_test_...'));

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const content = (
    <html lang="en" className={`${anton.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#FDB813] p-1.5 text-[#16243D] sm:p-3 lg:p-4">
        <div className="mx-auto flex min-h-[calc(100dvh-0.75rem)] max-w-[1440px] flex-col overflow-hidden rounded-lg border-[3px] border-[#14489B] bg-[#FAF5EA] shadow-[0_12px_40px_rgba(14,53,117,0.22)] sm:min-h-[calc(100dvh-1.5rem)] lg:min-h-[calc(100dvh-2rem)]">
          {/* Retro Browser Window Top Bar */}
          <div className="flex h-7 shrink-0 items-center gap-1.5 border-b-[2.5px] border-[#14489B] bg-[#FAF5EA] px-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#14489B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#14489B]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#14489B]" />
            <span className="ml-auto font-mono text-[10px] font-semibold uppercase tracking-widest text-[#14489B]/70">
              twiggy-genie.ai · mcp-ready
            </span>
          </div>

          <NavHeader clerkEnabled={clerkEnabled} />
          <main className="zine-paper flex-1 overflow-x-hidden">{children}</main>
          <ZineMarquee />
        </div>
      </body>
    </html>
  );

  return clerkEnabled ? <ClerkProvider>{content}</ClerkProvider> : content;
}
