'use client';
/**
 * Partner View page — embeds the partner-portal via iframe.
 *
 * @module-federation/nextjs-mf does not support the App Router, so the
 * partner-portal is served as an iframe (see web/next.config.js comment and
 * docs/adr/003-microfrontends.md). The partner-portal still exposes
 * TaskList via Module Federation for future migration to
 * @module-federation/enhanced.
 */
import { ExternalLink, Loader2 } from 'lucide-react';
import { useState } from 'react';

const PARTNER_PORTAL_URL =
  process.env.NEXT_PUBLIC_PARTNER_PORTAL_URL ?? 'http://localhost:3002';

export default function PartnerViewPage() {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900">Partner Task View</h1>
          <a
            href={PARTNER_PORTAL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-gray-400 hover:text-gray-600"
          >
            <ExternalLink size={16} />
          </a>
        </div>
        <p className="text-sm text-gray-500 mt-1">
          Served from the partner-portal app ({PARTNER_PORTAL_URL}). The two apps
          are deployed and versioned independently.
        </p>
      </div>

      <div className="relative bg-white rounded-xl border border-gray-200 overflow-hidden" style={{ height: '70vh' }}>
        {!loaded && (
          <div className="absolute inset-0 flex items-center justify-center bg-white z-10">
            <Loader2 size={24} className="animate-spin text-gray-400" />
          </div>
        )}
        <iframe
          src={`${PARTNER_PORTAL_URL}/tasks`}
          className="w-full h-full border-0"
          title="Partner Portal – Task List"
          onLoad={() => setLoaded(true)}
        />
      </div>
    </div>
  );
}
