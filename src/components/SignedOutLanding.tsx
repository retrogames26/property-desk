import { ArrowRight, KeyRound } from 'lucide-react';
import { PROPERTY_IMAGE_ASSETS } from '../validation/schemas';

interface SignedOutLandingProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

export function SignedOutLanding({ onSignIn, signingIn, authError }: SignedOutLandingProps) {
  return (
    <main className="max-w-6xl mx-auto px-6 py-12 lg:py-20 space-y-16">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-8">
          <div className="space-y-5">
            <p className="text-xs font-mono tracking-wider text-[#C9A24D]">
              Property Visit Operations &amp; AI Scheduling
            </p>
            <h1
              className="font-display text-4xl sm:text-5xl font-semibold text-[#F5F6F8] leading-[1.08] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Property Desk for curated viewings, agent dispatch, and conflict-free scheduling.
            </h1>
            <p className="text-base text-[#9AA3B2] leading-relaxed max-w-xl">
              Blackthorn Property Desk unifies client intake, external referral realtors, internal
              viewing agents, daily and weekly visit calendars, and an AI scheduling assistant
              backed by Firebase Authentication and Cloud Firestore.
            </p>
          </div>

          <div className="space-y-4">
            {authError && (
              <div className="px-4 py-3 text-xs text-[#FCA5A5] bg-[#DC2626]/10 border border-[#DC2626]/40 rounded-md max-w-md">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                disabled={signingIn}
                onClick={onSignIn}
                className="inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-semibold bg-[#C9A24D] text-[#0B0D10] rounded-md hover:bg-[#D8B464] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <KeyRound className="w-4 h-4" />
                {signingIn ? 'Connecting...' : 'Sign in with Google'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <span className="text-xs text-[#8D96A6]">
                Role-scoped access for Desk Admins and Viewing Agents
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-3 min-h-[340px]">
          <div className="relative rounded-md overflow-hidden border border-[#242A35]">
            <img
              src={PROPERTY_IMAGE_ASSETS.manor.src}
              alt="Neo-Gothic stone manor facade"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute bottom-3 left-3 right-3">
              <p className="text-xs font-mono text-[#C9A24D]">Newport, RI</p>
              <p className="font-display text-lg text-[#F5F6F8]">Ravenscroft Stone Manor</p>
            </div>
          </div>

          <div className="grid grid-rows-2 gap-3">
            <div className="relative rounded-md overflow-hidden border border-[#242A35]">
              <img
                src={PROPERTY_IMAGE_ASSETS.townhouse.src}
                alt="Victorian Gothic rowhouse terrace"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3">
                <p className="font-display text-base text-[#F5F6F8]">Bramwell Rowhouse</p>
              </div>
            </div>

            <div className="relative rounded-md overflow-hidden border border-[#242A35]">
              <img
                src={PROPERTY_IMAGE_ASSETS.abbey.src}
                alt="Stone Gothic country abbey estate"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3">
                <p className="font-display text-base text-[#F5F6F8]">Whitmore Abbey Estate</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#242A35] border border-[#242A35] rounded-md overflow-hidden">
        <div className="bg-[#11141B] p-6 space-y-2">
          <p className="text-xs font-mono text-[#C9A24D]">01. AI Scheduling</p>
          <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
            Conflict-Free Slots
          </h2>
          <p className="text-xs text-[#9AA3B2] leading-relaxed">
            Checks property hours, agent working days, unavailable dates, and existing bookings before confirming.
          </p>
        </div>

        <div className="bg-[#11141B] p-6 space-y-2">
          <p className="text-xs font-mono text-[#C9A24D]">02. Contact Isolation</p>
          <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
            Realtors vs. Agents
          </h2>
          <p className="text-xs text-[#9AA3B2] leading-relaxed">
            Maintains external referral realtors separately from internal property viewing agents.
          </p>
        </div>

        <div className="bg-[#11141B] p-6 space-y-2">
          <p className="text-xs font-mono text-[#C9A24D]">03. Admin Console</p>
          <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
            Daily &amp; Weekly Desk
          </h2>
          <p className="text-xs text-[#9AA3B2] leading-relaxed">
            Approve requests, assign viewing agents, reschedule appointments, and manage full CRUD records.
          </p>
        </div>

        <div className="bg-[#11141B] p-6 space-y-2">
          <p className="text-xs font-mono text-[#C9A24D]">04. Agent Console</p>
          <h2 className="font-display text-xl font-semibold text-[#F5F6F8]">
            Scoped Field Portal
          </h2>
          <p className="text-xs text-[#9AA3B2] leading-relaxed">
            Viewing agents see only their assigned visits, relevant client contacts, and personal availability.
          </p>
        </div>
      </section>
    </main>
  );
}
