import { FINANCE_SHARE_ERROR_QUERY_PARAM, FINANCE_SHARE_NOT_READY } from '@/lib/finance/share/protocol';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
    AUTH_PATHS,
    getSafeNextPath,
    PUBLIC_AUTH_PATH_PREFIXES,
} from '@/lib/auth/routes';

type PendingCookie = {
    name: string;
    value: string;
    options: CookieOptions;
};

export async function middleware(request: NextRequest) {
    // A missed service-worker handoff must never forward multipart images to a
    // page as a POST. The destination still performs normal authentication.
    if (request.method === 'POST' && request.nextUrl.pathname === '/share-target/finance') {
        const target = new URL('/finance/add', request.url);
        target.searchParams.set(FINANCE_SHARE_ERROR_QUERY_PARAM, FINANCE_SHARE_NOT_READY);
        const response = NextResponse.redirect(target, 303);
        response.headers.set('Cache-Control', 'private, no-store');
        return response;
    }

    const pendingCookies: PendingCookie[] = [];
    const pendingHeaders = new Headers();

    const applySupabaseState = (response: NextResponse) => {
        pendingCookies.forEach(({ name, value, options }) => {
            response.cookies.set({ name, value, ...options });
        });
        pendingHeaders.forEach((value, name) => {
            response.headers.set(name, value);
        });
        return response;
    };

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet, responseHeaders) {
                    cookiesToSet.forEach(({ name, value }) => {
                        request.cookies.set(name, value);
                    });
                    pendingCookies.push(...cookiesToSet);
                    Object.entries(responseHeaders).forEach(([name, value]) => {
                        pendingHeaders.set(name, value);
                    });
                },
            },
        }
    );

    // Refresh session if expired
    const {
        data: { user },
    } = await supabase.auth.getUser();

    // Public routes - allow access without authentication
    const isPublicPath = PUBLIC_AUTH_PATH_PREFIXES.some((path) =>
        request.nextUrl.pathname.startsWith(path)
    );

    // If NOT public path and NOT authenticated, redirect to login
    if (!isPublicPath && !user) {
        const url = request.nextUrl.clone();
        url.pathname = '/login';
        if (request.nextUrl.pathname === '/inventory/quick-action') {
            url.search = '';
            url.searchParams.set('next', request.nextUrl.pathname);
        } else if (request.nextUrl.pathname === '/companion/pair') {
            url.search = '';
            url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
        }
        return applySupabaseState(NextResponse.redirect(url));
    }

    // If logged in and trying to access login page, redirect to dashboard
    const isLoginRoute =
        request.nextUrl.pathname === AUTH_PATHS.signIn ||
        request.nextUrl.pathname.startsWith(`${AUTH_PATHS.signIn}/`);
    const isPasswordRecovery = request.nextUrl.pathname === AUTH_PATHS.resetPassword;

    if (user && isLoginRoute && !isPasswordRecovery) {
        const url = request.nextUrl.clone();
        const next = request.nextUrl.searchParams.get('next');
        if (next) return applySupabaseState(NextResponse.redirect(new URL(getSafeNextPath(next), url.origin)));
        url.pathname = '/';
        return applySupabaseState(NextResponse.redirect(url));
    }

    return applySupabaseState(NextResponse.next({ request }));
}

export const config = {
    matcher: [
        /*
         * Match all request paths except for the ones starting with:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - api (API routes)
         */
        '/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)',
    ],
};
