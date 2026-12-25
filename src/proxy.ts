import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import type { NextFetchEvent, NextRequest } from 'next/server';

const clerkEnabled = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.CLERK_SECRET_KEY &&
    !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.includes('pk_test_...'),
);

const runClerk = clerkMiddleware();

export function proxy(req: NextRequest, event: NextFetchEvent) {
  // Never run Clerk middleware on /mcp or /api/eval/token so bearer-only clients stay zero-overhead
  if (!clerkEnabled || req.nextUrl.pathname.startsWith('/mcp') || req.nextUrl.pathname.startsWith('/api/eval')) {
    return NextResponse.next();
  }
  return runClerk(req, event);
}

export const config = {
  matcher: ['/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)', '/(api|trpc)(.*)'],
};
