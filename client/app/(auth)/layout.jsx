import { MessageSquareText, FileText, Briefcase, Zap } from 'lucide-react';

export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between bg-gradient-to-br from-brand-700 via-brand-600 to-violet-600 p-12 text-white">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-violet-300/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
            <MessageSquareText size={22} />
          </div>
          <span className="text-2xl font-bold tracking-tight">PulseChat</span>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Conversations that move teams forward.
          </h1>
          <p className="mt-4 text-white/80">
            Real-time messaging, group statistics, business workspaces with tasks and notes — all in one place.
          </p>
          <div className="mt-8 space-y-3 text-sm">
            {[
              { icon: Zap, text: 'Real-time 1-to-1 and group messaging with full delivery receipts' },
              { icon: FileText, text: 'Rich file and image sharing in every chat' },
              { icon: Briefcase, text: 'Team workspaces with tasks, notes, calendar and shared files' },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-white/85">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <Icon size={16} />
                </div>
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/60">© {new Date().getFullYear()} PulseChat</p>
      </div>

      <div className="flex items-center justify-center bg-surface px-6 py-10">
        <div className="w-full max-w-sm">{children}</div>
      </div>
    </div>
  );
}
