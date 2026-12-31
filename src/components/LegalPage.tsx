import { ArrowLeft, ExternalLink, FileText, ShieldCheck } from 'lucide-react';

export type LegalDocKind = 'privacy' | 'terms';

interface LegalPageProps {
  kind: LegalDocKind;
  onNavigate: (path: string) => void;
}

const EFFECTIVE_DATE = 'December 31, 2026';
const CONTACT_EMAIL = 'geminihubwebs@gmail.com';

export function LegalPage({ kind, onNavigate }: LegalPageProps) {
  const isPrivacy = kind === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service';
  const Icon = isPrivacy ? ShieldCheck : FileText;

  return (
    <div className="studio-ambient-bg min-h-screen text-[#F1F5F9]">
      {/* Clean standalone header without bottom pill nav */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#07090F]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-3xl items-center justify-between gap-3 px-4 sm:px-6">
          <a
            href="/vault"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/vault');
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Vault</span>
          </a>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-2.5 min-w-0"
          >
            <img
              src="/cube-canvas-logo-hd.png"
              alt="Cube Canvas"
              className="h-8 w-8 rounded-lg object-cover ring-1 ring-white/15 shadow-[0_4px_12px_rgba(250,204,21,0.2)]"
            />
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              Cube Canvas
            </span>
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-20 pt-8 sm:px-6">
        <article className="glass-card rounded-[28px] p-6 sm:p-10 space-y-8">
          <div className="border-b border-white/10 pb-6 space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#38BDF8]/25 bg-[#38BDF8]/10 px-3 py-1 text-xs font-semibold text-[#38BDF8]">
              <Icon className="h-3.5 w-3.5" />
              <span>Cube Canvas Legal</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              {title}
            </h1>
            <p className="text-sm text-slate-400">
              Effective date: <span className="text-slate-200">{EFFECTIVE_DATE}</span>
            </p>
          </div>

          {isPrivacy ? (
            <div className="space-y-6 text-sm leading-relaxed text-slate-300">
              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">1. Overview</h2>
                <p>
                  Cube Canvas is a 3D Rubik&apos;s Cube mosaic video studio designed to render original animation projects into MP4 videos and optionally upload or schedule those finished videos to a user&apos;s own YouTube channel using Google OAuth 2.0 and the YouTube Data API v3.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">2. Information We Access</h2>
                <p>
                  When a user connects a Google / YouTube account, Cube Canvas requests only the minimal permission required to publish content:
                </p>
                <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
                  <li>
                    <code className="font-mono text-xs text-[#FACC15]">https://www.googleapis.com/auth/youtube.upload</code> — used strictly to upload rendered MP4 video files along with their chosen title, description, tags, and scheduled publish time to the authorized user&apos;s YouTube channel.
                  </li>
                </ul>
                <p>
                  Cube Canvas does <strong className="text-white">not</strong> read private messages, contacts, comments, playlists, watch history, or Google Drive files, and does not sell, rent, or share any Google user data with third parties.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">3. How We Use &amp; Store Data</h2>
                <ul className="list-disc space-y-1.5 pl-5 text-slate-300">
                  <li>
                    OAuth credentials and refresh tokens are stored exclusively as encrypted server-side / repository secrets (never exposed in client-side browser code) solely to complete user-initiated video uploads.
                  </li>
                  <li>
                    Project preferences such as preview quality mode are stored locally in the user&apos;s own browser (<code className="font-mono text-xs text-[#38BDF8]">localStorage</code>).
                  </li>
                  <li>
                    Cube Canvas uses <strong className="text-white">YouTube API Services</strong> and adheres to the{' '}
                    <a
                      href="https://developers.google.com/terms/api-services-user-data-policy"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#38BDF8] underline underline-offset-4 hover:text-[#FACC15]"
                    >
                      Google API Services User Data Policy
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    , including the Limited Use requirements.
                  </li>
                </ul>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">4. Google Privacy Policy &amp; Revoking Access</h2>
                <p>
                  Data processed by YouTube API Services is also governed by the{' '}
                  <a
                    href="https://policies.google.com/privacy"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#38BDF8] underline underline-offset-4 hover:text-[#FACC15]"
                  >
                    Google Privacy Policy
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  . You may revoke Cube Canvas&apos;s access to your Google account and YouTube channel at any time from the{' '}
                  <a
                    href="https://myaccount.google.com/permissions"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#38BDF8] underline underline-offset-4 hover:text-[#FACC15]"
                  >
                    Google Security Permissions page
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  .
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">5. Data Retention &amp; Deletion</h2>
                <p>
                  Cube Canvas does not operate an external tracking database or retain personal viewing profiles. Temporary rendered video artifacts stored inside GitHub Actions automatically expire according to repository retention settings (14 days by default). To request deletion of any stored secrets or ask privacy questions, contact us at the email below.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">6. Contact</h2>
                <p>
                  For any questions regarding this Privacy Policy, email{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="font-medium text-[#FACC15] underline underline-offset-4 hover:text-white"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-6 text-sm leading-relaxed text-slate-300">
              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">1. Acceptance of Terms</h2>
                <p>
                  By accessing or using Cube Canvas, you agree to these Terms of Service. If you use Cube Canvas&apos;s optional YouTube upload and scheduling features, you also agree to be bound by the{' '}
                  <a
                    href="https://www.youtube.com/t/terms"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#38BDF8] underline underline-offset-4 hover:text-[#FACC15]"
                  >
                    YouTube Terms of Service
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  .
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">2. Purpose of the Service</h2>
                <p>
                  Cube Canvas is a creative 3D video studio used to preview, render, export, and optionally publish Rubik&apos;s Cube mosaic videos created by the workspace owner to their own authorized social channels.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">3. User Content &amp; Responsibilities</h2>
                <p>
                  You remain responsible for all artwork images, audio tracks, titles, descriptions, and rendered videos you create, export, or publish using Cube Canvas. You agree not to upload content that violates applicable laws, third-party copyrights, or platform community guidelines (including YouTube&apos;s Community Guidelines).
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">4. API Integrations &amp; Availability</h2>
                <p>
                  Cloud rendering and publishing rely on third-party services including GitHub Actions, Vercel, and YouTube Data API v3. Availability, daily quotas, processing speeds, and privacy review rules are governed by those respective providers. Cube Canvas is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">5. Account Authorization &amp; Termination</h2>
                <p>
                  You may disconnect Cube Canvas from your Google account at any time via{' '}
                  <a
                    href="https://myaccount.google.com/permissions"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#38BDF8] underline underline-offset-4 hover:text-[#FACC15]"
                  >
                    Google Account Permissions
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  . We may update these Terms from time to time by revising the effective date above.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-lg font-bold text-white">6. Contact</h2>
                <p>
                  Questions about these Terms of Service can be sent to{' '}
                  <a
                    href={`mailto:${CONTACT_EMAIL}`}
                    className="font-medium text-[#FACC15] underline underline-offset-4 hover:text-white"
                  >
                    {CONTACT_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </div>
          )}

          {/* Switch directly between standalone legal pages */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400">
            <span>© {new Date().getFullYear()} Cube Canvas</span>
            <div className="flex items-center gap-4">
              <a
                href="/vault/privacy-policy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/vault/privacy-policy');
                }}
                className={`font-semibold transition-colors ${
                  isPrivacy ? 'text-[#FACC15]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Privacy Policy
              </a>
              <span aria-hidden="true" className="text-white/20">·</span>
              <a
                href="/vault/terms-of-service"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/vault/terms-of-service');
                }}
                className={`font-semibold transition-colors ${
                  !isPrivacy ? 'text-[#FACC15]' : 'text-slate-400 hover:text-white'
                }`}
              >
                Terms of Service
              </a>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}
