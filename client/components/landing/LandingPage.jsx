'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  MessageSquareText, Briefcase, ClipboardList, FolderOpen, StickyNote, CalendarDays,
  Zap, Globe, Bell, Users, ArrowRight, Moon, Sun, Check, BarChart3, Mic, Search,
  FileText, Image as ImageIcon, Smile, Paperclip, Send, Video, Phone,
} from 'lucide-react';
import { useAuthStore } from '../../lib/stores/authStore';

const FEATURES = [
  { icon: Zap, title: 'Real-time chat', text: 'Lightning-fast one-to-one and group messaging with typing indicators, read receipts and presence.' },
  { icon: Users, title: 'Groups', text: 'Rich group conversations with member stats, shared media and group-level analytics.' },
  { icon: Briefcase, title: 'Business workspaces', text: 'Separate spaces for every team with role-based access and an owner-led permission model.' },
  { icon: ClipboardList, title: 'Tasks', text: 'Assign tasks to teammates, track status across columns and convert chat messages into tasks.' },
  { icon: FolderOpen, title: 'Files', text: 'Share files and images in any chat or workspace, with previews and download links.' },
  { icon: StickyNote, title: 'Notes', text: 'Keep shared team notes for meetings, ideas and documentation, searchable in one place.' },
  { icon: CalendarDays, title: 'Calendar', text: 'Plan events and deadlines as a team with attendees and shared workspace schedules.' },
  { icon: Globe, title: 'Message translation', text: 'Translate any message into your language and keep conversations moving across borders.' },
  { icon: Bell, title: 'Notifications', text: 'Stay in the loop with mentions, replies, task assignments and workspace updates.' },
  { icon: BarChart3, title: 'Team insights', text: 'Understand activity with per-member and daily message analytics across chats and workspaces.' },
  { icon: Mic, title: 'Voice messages', text: 'Capture voice notes and share them instantly with a beautiful inline player.' },
  { icon: Search, title: 'Global search', text: 'Find people, messages, files and workspace content from a single search box.' },
];

export default function LandingPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  useEffect(() => {
    const unsub = useAuthStore.subscribe((s) => {
      if (s.user) router.replace('/chat');
    });
    return () => unsub();
  }, [router]);

  return (
    <div className="h-full overflow-y-auto">
      <Header theme={theme} onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
      <Hero />
      <Features />
      <ChatPreview />
      <WorkspacePreview />
      <Cta />
      <Footer />
    </div>
  );
}

function Header({ theme, onToggleTheme }) {
  return (
    <header className="sticky top-0 z-40 border-b border-edge/70 bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-5">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-violet-500 text-white shadow-soft">
            <MessageSquareText size={18} />
          </div>
          <span className="text-lg font-bold tracking-tight">PulseChat</span>
        </Link>

        <nav className="ml-6 hidden items-center gap-6 text-sm font-medium text-muted md:flex">
          <a href="#features" className="transition hover:text-main">Features</a>
          <a href="#chat" className="transition hover:text-main">Chat</a>
          <a href="#workspace" className="transition hover:text-main">Workspace</a>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button onClick={onToggleTheme} className="btn-ghost !rounded-xl !p-2" title="Toggle theme">
            <Sun size={17} className={theme === 'dark' ? 'hidden' : ''} />
            <Moon size={17} className={theme === 'dark' ? '' : 'hidden'} />
          </button>
          <Link href="/login" className="btn-ghost hidden sm:inline-flex">Log in</Link>
          <Link href="/register" className="btn-primary">
            Get started <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="app-gradient relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-16 sm:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <span className="chip border border-accent/30 bg-accent-soft text-accent">
            <Zap size={12} /> Messaging + team collaboration, together
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
            Chat. Collaborate.
            <br />
            <span className="bg-gradient-to-r from-accent to-violet-500 bg-clip-text text-transparent">Get things done.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-base text-muted sm:text-lg">
            PulseChat is a modern communication platform for personal chats and business workspaces —
            with real-time messaging, tasks, files, notes and a calendar that keep your team in sync.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="btn-primary !px-6 !py-3 !text-base">
              Start for free <ArrowRight size={17} />
            </Link>
            <a href="#chat" className="btn-outline !px-6 !py-3 !text-base">
              See it in action
            </a>
          </div>
          <p className="mt-4 text-xs text-muted">Free during beta · No credit card required</p>
        </div>

        <ChatMockup />
      </div>
    </section>
  );
}

function ChatMockup() {
  const messages = [
    { mine: false, name: 'Sara', text: 'Hey! Did you review the Q3 roadmap?', time: '09:41' },
    { mine: true, text: 'Almost done — just finishing the task list.', time: '09:42' },
    { mine: false, name: 'Sara', text: 'Perfect. Ping me when it’s ready 🚀', time: '09:43' },
    { mine: true, text: 'Will do. Also scheduling the kickoff meeting.', time: '09:44' },
  ];
  return (
    <div className="relative mx-auto mt-16 max-w-4xl">
      <div className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-accent/20 to-violet-500/10 blur-2xl" />
      <div className="card relative overflow-hidden bg-surface/90 shadow-lift backdrop-blur">
        <div className="flex items-center gap-2 border-b border-edge px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-violet-500 text-xs font-bold text-white">AP</div>
          <div className="min-w-0">
            <p className="text-sm font-semibold">Acme Product Team</p>
            <p className="flex items-center gap-1.5 text-xs text-muted"><span className="h-1.5 w-1.5 rounded-full bg-success" /> 6 online · 14 members</p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            {[Search, Phone, Video].map((Icon, i) => (
              <span key={i} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted"><Icon size={16} /></span>
            ))}
          </div>
        </div>
        <div className="space-y-3 px-5 py-5">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${m.mine ? 'rounded-tr-md bg-bubble-mine text-white' : 'rounded-tl-md bg-bubble text-main'}`}>
                {!m.mine && <p className="mb-0.5 text-xs font-semibold text-accent">{m.name}</p>}
                <p>{m.text}</p>
                <p className={`mt-1 text-right text-[10px] ${m.mine ? 'opacity-70' : 'text-muted'}`}>{m.time}</p>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-1.5 px-1 text-xs text-muted">
            <span className="flex gap-1">
              {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-muted" style={{ animationDelay: `${i * 0.15}s` }} />)}
            </span>
            Sara is typing…
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-edge px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl text-muted"><Paperclip size={17} /></span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl text-muted"><Smile size={17} /></span>
          <div className="h-10 flex-1 rounded-xl bg-surface-2 px-3.5 py-2.5 text-sm text-muted">Type a message…</div>
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent text-white"><Send size={16} /></span>
        </div>
      </div>
    </div>
  );
}

function Features() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-5 py-20 sm:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">Everything in one place</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">A complete platform for how modern teams work</h2>
        <p className="mt-4 text-muted">From a quick direct message to a full project workspace — PulseChat scales with your communication.</p>
      </div>
      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="card group bg-surface p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent transition group-hover:scale-105">
              <Icon size={20} />
            </div>
            <h3 className="mt-4 text-base font-semibold">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function ChatPreview() {
  const items = [
    { icon: MessageSquareText, text: 'Direct messages, groups and workspaces in one sidebar' },
    { icon: Check, text: 'Delivered and read receipts, typing indicators and online presence' },
    { icon: Smile, text: 'Reactions, replies, editing, starring and message translation' },
    { icon: Mic, text: 'Voice messages, image and file attachments with inline previews' },
    { icon: Globe, text: 'Translate any message into your preferred language' },
    { icon: Search, text: 'Search inside chats and across the entire platform' },
  ];
  return (
    <section id="chat" className="border-y border-edge bg-surface-2/50">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 sm:py-24 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">Pulse Chat</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Messaging that feels instant</h2>
          <p className="mt-4 text-muted">
            A clean, focused chat experience — with every tool you need to have great conversations,
            whether it's a quick DM or a busy group channel.
          </p>
          <ul className="mt-8 space-y-4">
            {items.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent"><Icon size={15} /></span>
                <span className="text-sm text-main">{text}</span>
              </li>
            ))}
          </ul>
          <Link href="/register" className="btn-primary mt-8">
            Try messaging free <ArrowRight size={15} />
          </Link>
        </div>

        <div className="card overflow-hidden bg-surface shadow-lift">
          <div className="flex items-center justify-between border-b border-edge px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-sm font-bold text-white">DM</div>
              <div>
                <p className="text-sm font-semibold">Dana Miller</p>
                <p className="flex items-center gap-1.5 text-xs text-muted"><span className="h-1.5 w-1.5 rounded-full bg-success" /> Online</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {[Phone, Video, BarChart3].map((Icon, i) => (
                <span key={i} className="flex h-8 w-8 items-center justify-center rounded-lg text-muted"><Icon size={16} /></span>
              ))}
            </div>
          </div>
          <div className="space-y-3 px-4 py-5">
            <div className="flex justify-start">
              <div className="max-w-[80%] rounded-2xl rounded-tl-md bg-bubble px-3.5 py-2 text-sm">
                <p>Can you share the final numbers?</p>
                <p className="mt-1 text-right text-[10px] text-muted">10:12</p>
              </div>
            </div>
            <div className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-tr-md bg-bubble-mine px-3.5 py-2 text-sm text-white">
                <p>Sure — sending the summary file now.</p>
                <p className="mt-1 flex items-center justify-end gap-1 text-right text-[10px] opacity-70">10:12</p>
              </div>
            </div>
            <div className="flex justify-end">
              <div className="flex items-center gap-3 rounded-2xl rounded-tr-md bg-bubble-mine px-3.5 py-2.5 text-sm text-white">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20"><FileText size={16} /></span>
                <div>
                  <p className="text-sm font-medium">Q3-summary.pdf</p>
                  <p className="text-[10px] opacity-70">1.2 MB</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function WorkspacePreview() {
  const tasks = [
    { title: 'Design onboarding flow', tag: 'In progress', color: 'text-amber-500 bg-amber-500/10', dots: 'bg-amber-400' },
    { title: 'Ship mobile push notifications', tag: 'In progress', color: 'text-amber-500 bg-amber-500/10', dots: 'bg-amber-400' },
    { title: 'Finalize Q3 roadmap', tag: 'Done', color: 'text-success bg-success/10', dots: 'bg-success' },
  ];
  return (
    <section id="workspace" className="mx-auto max-w-6xl px-5 py-20 sm:py-24">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">Pulse Workspace</p>
        <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Run projects without leaving the conversation</h2>
        <p className="mt-4 text-muted">
          Each workspace has its own chat, tasks, files, notes and calendar — with an activity feed
          and analytics that show exactly what's happening.
        </p>
      </div>

      <div className="mt-14 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="card bg-surface p-5 shadow-lift">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Team tasks</h3>
              <p className="text-xs text-muted">2 of 6 completed</p>
            </div>
            <span className="chip bg-accent text-white">New task</span>
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3">
            {['To do', 'In progress', 'Done'].map((col) => (
              <div key={col} className="rounded-xl border border-edge bg-surface-2/60 p-2.5">
                <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{col}</p>
                <div className="space-y-2">
                  {col === 'In progress' && (
                    <>
                      <div className="rounded-lg bg-surface p-2.5 shadow-sm"><p className="text-[11px] font-medium">Redesign dashboard</p><span className="chip mt-1.5 bg-amber-500/10 text-amber-500">high</span></div>
                      <div className="rounded-lg bg-surface p-2.5 shadow-sm"><p className="text-[11px] font-medium">API rate limiting</p><span className="chip mt-1.5 bg-amber-500/10 text-amber-500">medium</span></div>
                    </>
                  )}
                  {col === 'Done' && (
                    <div className="rounded-lg bg-surface p-2.5 shadow-sm"><p className="text-[11px] font-medium">Mobile app v1</p><span className="chip mt-1.5 bg-success/10 text-success">done</span></div>
                  )}
                  {col === 'To do' && (
                    <div className="rounded-lg bg-surface p-2.5 shadow-sm"><p className="text-[11px] font-medium">Update docs</p><span className="chip mt-1.5 bg-amber-500/10 text-amber-500">low</span></div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="card bg-surface p-5 shadow-lift">
            <h3 className="mb-4 text-sm font-semibold">Upcoming events</h3>
            {[
              { title: 'Design sync', when: 'Today · 14:00', color: 'from-accent to-violet-500' },
              { title: 'Sprint planning', when: 'Tomorrow · 10:30', color: 'from-sky-500 to-accent' },
            ].map((e) => (
              <div key={e.title} className="mb-3 flex items-center gap-3 last:mb-0">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${e.color} text-xs font-bold text-white`}>
                  {e.title.split(' ').map((w) => w[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <p className="text-sm font-medium">{e.title}</p>
                  <p className="text-xs text-muted"><CalendarDays size={11} className="mr-1 inline" />{e.when}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="card bg-surface p-5 shadow-lift">
            <h3 className="mb-3 text-sm font-semibold">Recent activity</h3>
            {[
              { text: 'Sara completed “Mobile app v1”', icon: Check, cls: 'bg-success/10 text-success' },
              { text: 'Omar uploaded design-specs.pdf', icon: FileText, cls: 'bg-accent-soft text-accent' },
              { text: 'Dana joined the workspace', icon: Users, cls: 'bg-amber-500/10 text-amber-500' },
            ].map((a, i) => (
              <div key={i} className="mb-3 flex items-center gap-3 last:mb-0">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${a.cls}`}><a.icon size={15} /></span>
                <p className="text-xs text-main">{a.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Cta() {
  return (
    <section className="mx-auto max-w-6xl px-5 pb-20">
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-violet-700 px-8 py-16 text-center text-white shadow-lift sm:px-16">
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.4) 1px, transparent 0)', backgroundSize: '26px 26px' }} />
        <div className="absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-violet-300/20 blur-3xl" />
        <div className="relative mx-auto max-w-xl">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Start collaborating today</h2>
          <p className="mt-4 text-white/85">
            Create your free account, invite your team and set up your first workspace in minutes.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/register" className="btn bg-white !px-6 !py-3 !text-base text-brand-700 hover:bg-white/90">
              Get started <ArrowRight size={17} />
            </Link>
            <Link href="/login" className="btn border border-white/30 !px-6 !py-3 !text-base text-white hover:bg-white/10">
              I already have an account
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const FOOTER_LINKS = {
  Product: ['Features', 'Chat', 'Workspaces', 'Tasks', 'Security'],
  Company: ['About', 'Contact', 'Careers', 'Blog'],
  Legal: ['Privacy', 'Terms', 'Cookies'],
};

function Footer() {
  return (
    <footer className="border-t border-edge bg-surface-2/50">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-violet-500 text-white">
              <MessageSquareText size={18} />
            </div>
            <span className="text-lg font-bold tracking-tight">PulseChat</span>
          </div>
          <p className="mt-4 max-w-xs text-sm text-muted">
            Real-time messaging and team collaboration in one premium platform. Built for modern teams.
          </p>
          <div className="mt-5 flex items-center gap-2">
            {['X', 'G', 'In', 'Y'].map((s) => (
              <a key={s} href="#" className="flex h-9 w-9 items-center justify-center rounded-lg border border-edge bg-surface text-xs font-bold text-muted transition hover:border-accent/40 hover:text-accent">
                {s}
              </a>
            ))}
          </div>
        </div>
        {Object.entries(FOOTER_LINKS).map(([group, links]) => (
          <div key={group}>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">{group}</p>
            <ul className="mt-4 space-y-2.5">
              {links.map((l) => (
                <li key={l}><a href="#" className="text-sm text-muted transition hover:text-main">{l}</a></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-edge">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} PulseChat. All rights reserved.</p>
          <p className="flex items-center gap-1.5"><Zap size={11} className="text-accent" /> Built for modern teams</p>
        </div>
      </div>
    </footer>
  );
}
