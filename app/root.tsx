import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
} from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { useAuthStore } from "~/lib/auth";
import { useEffect } from "react";
import { Toaster } from "sonner";

export const meta: Route.MetaFunction = () => [
  { title: "Proof — Defensible Resume Bullets" },
  {
    name: "description",
    content:
      "Open-core architectural extraction & grounding engine. Turn raw repositories into interview-defensible resume bullets with zero hallucinated metrics.",
  },
  { property: "og:title", content: "Proof — Defensible Resume Bullets" },
  {
    property: "og:description",
    content:
      "Open-core architectural extraction & grounding engine. Turn raw repositories into interview-defensible resume bullets with zero hallucinated metrics.",
  },
  { property: "og:type", content: "website" },
];

export const links: Route.LinksFunction = () => [
  {
    rel: "icon",
    type: "image/svg+xml",
    href: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23141D1B' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M8 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h3'/><path d='M16 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3'/><circle cx='12' cy='12' r='2.5' fill='%23C83E2B' stroke='none'/></svg>",
  },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "preload",
    as: "style",
    href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&display=swap",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400..600;1,6..72,400..600&display=swap",
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body
        suppressHydrationWarning
        className="bg-bg text-text min-h-screen selection:bg-accent/15 selection:text-accent"
      >
        {children}
        <Toaster
          position="bottom-right"
          theme="light"
          toastOptions={{
            className: "bg-surface border border-border-strong text-text font-sans text-xs shadow-lg",
          }}
        />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  const init = useAuthStore((s) => s.init);

  useEffect(() => {
    init();
  }, [init]);

  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Error";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404 ? "The requested page could not be found." : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-bg text-text">
      <div className="max-w-md w-full bg-surface border border-border-strong rounded-xl p-6 shadow-sm space-y-4">
        <h1 className="font-display text-xl font-semibold text-flag">{message}</h1>
        <p className="text-sm text-text-dim">{details}</p>
        {stack && (
          <pre className="w-full p-3 bg-workbench rounded-lg text-xs font-mono text-[#eceff4] overflow-x-auto">
            <code>{stack}</code>
          </pre>
        )}
        <a
          href="/"
          className="inline-block text-xs font-medium text-accent hover:underline"
        >
          Return to Home
        </a>
      </div>
    </main>
  );
}
