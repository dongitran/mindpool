import { motion } from 'framer-motion';

import { useAuthStore } from '../../stores/authStore';

// ── Animated typewriter for mock agent messages ──────────────────────────────
const MOCK_MESSAGES = [
  {
    initials: 'BS',
    name: 'Business Strategist',
    color: '#3dffc0',
    text: 'Freemium only works when CAC is 3x lower than LTV. For B2B, I recommend value-based pricing from day one…',
  },
  {
    initials: 'DA',
    name: 'Data Analyst',
    color: '#8b7cf8',
    text: 'Data shows 73% of successful B2B SaaS use tiered pricing. Freemium conversion sits at just 2–5%…',
  },
  {
    initials: 'ME',
    name: 'Marketing Expert',
    color: '#ffc46b',
    text: 'Agreed. Add anchoring effect on your pricing page — position the middle tier as "Most Popular"…',
  },
];

function AgentMessage({
  initials, name, color, text,
}: {
  initials: string; name: string; color: string; text: string; delay: number;
}) {
  return (
    <div className="flex gap-3.5">
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-bold flex-shrink-0 mt-0.5"
        style={{
          background: `${color}12`,
          border: `1px solid ${color}20`,
          color,
        }}
      >
        {initials}
      </div>
      <div className="min-w-0">
        <div className="text-[11px] font-semibold mb-0.5" style={{ color }}>{name}</div>
        <div className="text-[12.5px] leading-[1.65]" style={{ color: 'rgba(228,228,244,0.45)' }}>
          {text}
        </div>
      </div>
    </div>
  );
}

// ── Main Section ─────────────────────────────────────────────────────────────
export function HeroSection() {
  const openAuthPrompt = useAuthStore((s) => s.openAuthPrompt);

  return (
    <section className="relative flex flex-col items-center text-center pt-14 pb-24 px-6 overflow-hidden">
      {/* ── Background layers ── */}
      <div
        className="absolute top-[-120px] left-1/2 -translate-x-1/2 w-[1000px] h-[800px] pointer-events-none"
        style={{ background: 'radial-gradient(ellipse 60% 55%, rgba(61,255,192,0.06) 0%, rgba(139,124,248,0.03) 40%, transparent 70%)' }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.018) 1px, transparent 1px),' +
            'linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 65% 55% at 50% 25%, black 10%, transparent 60%)',
          WebkitMaskImage: 'radial-gradient(ellipse 65% 55% at 50% 25%, black 10%, transparent 60%)',
        }}
      />

      {/* ── Nav ── */}
      <motion.nav
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-[1000px] flex items-center justify-between mb-20"
      >
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-sm"
            style={{ background: 'linear-gradient(135deg, #3dffc0, #8b7cf8)' }}
          >
            🧠
          </div>
          <span
            className="font-['DM_Serif_Display',serif] text-lg"
            style={{
              background: 'linear-gradient(135deg, #3dffc0, #8b7cf8)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            MindPool
          </span>
        </div>

        {/* Sign in — higher contrast */}
        <button
          onClick={openAuthPrompt}
          className="px-5 py-2 rounded-lg text-[13px] font-medium cursor-pointer transition-all duration-300 hover:text-text hover:border-white/20"
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.14)',
            color: 'rgba(228,228,244,0.8)',
          }}
        >
          Sign in
        </button>
      </motion.nav>

      {/* ── Badge ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="px-4 py-1.5 rounded-full text-[11px] font-medium tracking-wide mb-8 flex items-center gap-2"
        style={{
          background: 'rgba(61,255,192,0.06)',
          border: '1px solid rgba(61,255,192,0.12)',
          color: '#3dffc0',
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
        AI-Powered Expert Discussions
      </motion.div>

      {/* ── Heading ── */}
      <motion.h1
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="font-['DM_Serif_Display',serif] text-[46px] md:text-[60px] lg:text-[72px] leading-[1.08] tracking-[-1.5px] mb-6 max-w-[740px]"
      >
        <span style={{ color: '#e4e4f4' }}>Your ideas, debated by </span>
        <span
          style={{
            background: 'linear-gradient(135deg, #3dffc0 0%, #6ee7b7 40%, #8b7cf8 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          AI experts
        </span>
      </motion.h1>

      {/* ── Subtitle ── */}
      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.35 }}
        className="text-[16px] md:text-[18px] max-w-[540px] leading-[1.7] mb-10"
        style={{ color: '#6b6b90' }}
      >
        Describe any topic — MindPool assembles a panel of specialized AI agents
        who debate, challenge, and synthesize insights in real time.
      </motion.p>

      {/* ── CTA ── */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.45 }}
        className="flex flex-col items-center gap-4"
      >
        <button
          onClick={openAuthPrompt}
          className="group px-8 py-[15px] border-none rounded-lg text-[15px] font-bold cursor-pointer flex items-center gap-2.5 transition-all duration-300 tracking-[0.2px]"
          style={{
            background: 'linear-gradient(135deg, #3dffc0, #2de8a8)',
            color: '#080810',
            fontFamily: "'Sora', sans-serif",
            boxShadow: '0 4px 24px rgba(61,255,192,0.15)',
            transform: 'translateY(0)',
            transition: 'transform 0.25s ease, box-shadow 0.25s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = 'translateY(-3px)';
            e.currentTarget.style.boxShadow = '0 8px 40px rgba(61,255,192,0.35)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = 'translateY(0)';
            e.currentTarget.style.boxShadow = '0 4px 24px rgba(61,255,192,0.15)';
          }}
        >
          <svg className="w-[18px] h-[18px] flex-shrink-0" viewBox="0 0 24 24" fill="none">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          Get Started with Google
        </button>

        {/* Trust signals row */}
        <div className="flex items-center gap-4 text-[11px]" style={{ color: '#3a3a58' }}>
          <span>Free to use — no credit card required</span>
          <span className="w-px h-3" style={{ background: 'rgba(255,255,255,0.08)' }} />
          <span className="flex items-center gap-1">
            <span style={{ color: '#3dffc0' }}>⚡</span>
            Panel ready in ~3 seconds
          </span>
        </div>
      </motion.div>

      {/* ── Mock meeting preview ── */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.6 }}
        className="mt-16 w-full max-w-[680px] sm:max-w-[700px] relative px-2 sm:px-0"
      >
        {/* Glow behind card */}
        <div
          className="absolute inset-0 rounded-xl opacity-15"
          style={{
            background: 'linear-gradient(135deg, rgba(61,255,192,0.4), rgba(139,124,248,0.3))',
            filter: 'blur(60px)',
          }}
        />

        <div
          className="relative rounded-xl overflow-hidden"
          style={{
            background: 'rgba(15,15,26,0.9)',
            border: '1px solid rgba(255,255,255,0.07)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.3), 0 24px 80px rgba(0,0,0,0.4)',
          }}
        >
          {/* ── Window header ── */}
          <div
            className="px-5 py-3.5 flex items-center"
            style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}
          >
            <div className="flex gap-[6px] mr-5">
              <div className="w-[10px] h-[10px] rounded-full" style={{ background: 'rgba(255,107,107,0.65)' }} />
              <div className="w-[10px] h-[10px] rounded-full" style={{ background: 'rgba(255,196,107,0.45)' }} />
              <div className="w-[10px] h-[10px] rounded-full" style={{ background: 'rgba(61,255,192,0.45)' }} />
            </div>
            <div className="flex-1 flex items-center justify-center gap-2">
              <div className="w-[6px] h-[6px] rounded-full animate-pulse" style={{ background: '#3dffc0' }} />
              <span className="text-[12px] font-medium" style={{ color: 'rgba(228,228,244,0.7)' }}>
                Pricing strategy for B2B SaaS
              </span>
            </div>
            <div
              className="text-[10px] font-medium px-2.5 py-1 rounded-md"
              style={{
                background: 'rgba(61,255,192,0.06)',
                border: '1px solid rgba(61,255,192,0.15)',
                color: 'rgba(61,255,192,0.7)',
              }}
            >
              Live
            </div>
          </div>

          {/* ── Messages ── */}
          <div className="p-5 space-y-4" style={{ background: 'rgba(8,8,16,0.4)' }}>
            {MOCK_MESSAGES.map((m) => (
              <AgentMessage key={m.initials} {...m} delay={0.8 + MOCK_MESSAGES.indexOf(m) * 0.2} />
            ))}
          </div>

          {/* ── Typing indicator ── */}
          <div
            className="px-5 py-3 flex items-center gap-2"
            style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}
          >
            <span className="text-[11px]" style={{ color: '#3a3a58' }}>
              MindX is synthesizing…
            </span>
            <div className="flex gap-1 ml-1">
              <div className="w-1 h-1 rounded-full animate-typing-bounce" style={{ background: 'rgba(61,255,192,0.5)', animationDelay: '0ms' }} />
              <div className="w-1 h-1 rounded-full animate-typing-bounce" style={{ background: 'rgba(61,255,192,0.5)', animationDelay: '200ms' }} />
              <div className="w-1 h-1 rounded-full animate-typing-bounce" style={{ background: 'rgba(61,255,192,0.5)', animationDelay: '400ms' }} />
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
