import { motion } from 'framer-motion';
import { HeroSection } from '../components/landing/HeroSection';
import { FeaturesSection } from '../components/landing/FeaturesSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { TOPIC_PILLS } from '../constants/topicPills';
import { useAuthStore } from '../stores/authStore';
import { useAppStore } from '../stores/appStore';

// ── Topic pill hover class — avoids inline JS event handlers ─────────────────
// We use a dataset-based approach since TailwindCSS doesn't support dynamic colors.
// The glow color is encoded as a CSS variable on individual pills via style prop.
function TopicPill({ pill }: { pill: typeof TOPIC_PILLS[number] }) {
  const openAuthPrompt = useAuthStore((s) => s.openAuthPrompt);

  const handleClick = () => {
    useAppStore.getState().setInitialSetupTopic(pill.label);
    useAppStore.getState().setPendingReturnTo('/app/chat/new');
    openAuthPrompt();
  };

  return (
    <button
      key={pill.label}
      onClick={handleClick}
      className="topic-pill group px-4 py-2.5 rounded-lg text-[13px] cursor-pointer flex items-center gap-2.5"
      style={{ '--pill-accent': '#3dffc0' } as React.CSSProperties}
    >
      <span className="text-base">{pill.icon}</span>
      {pill.label}
    </button>
  );
}

export function LandingPage() {
  const openAuthPrompt = useAuthStore((s) => s.openAuthPrompt);

  return (
    <div className="min-h-screen" style={{ background: '#080810', color: '#e4e4f4' }}>
      <HeroSection />
      <FeaturesSection />
      <HowItWorksSection />

      {/* ── Topic pills ── */}
      <section className="py-28 md:py-32 px-6 relative">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[200px] h-px bg-gradient-to-r from-transparent via-border-light to-transparent" />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.6 }}
          className="max-w-[580px] mx-auto text-center"
        >
          <div
            className="text-[11px] font-semibold uppercase tracking-[3px] mb-4"
            style={{ color: '#ffc46b' }}
          >
            Try it now
          </div>
          <h2 className="font-['DM_Serif_Display',serif] text-[28px] md:text-[36px] leading-[1.15] tracking-[-0.5px] mb-10">
            <span style={{ color: '#e4e4f4' }}>Pick a topic, </span>
            <span style={{ color: '#6b6b90' }}>start a discussion</span>
          </h2>

          <div className="flex flex-wrap gap-3 justify-center">
            {TOPIC_PILLS.map((pill) => (
              <TopicPill key={pill.label} pill={pill} />
            ))}
          </div>
        </motion.div>
      </section>

      {/* ── Final CTA ── */}
      <section className="py-28 md:py-32 px-6 relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[200px] h-px bg-gradient-to-r from-transparent via-border-light to-transparent" />

        {/* Background glow */}
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse, rgba(61,255,192,0.04) 0%, rgba(139,124,248,0.02) 40%, transparent 65%)',
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.6 }}
          className="max-w-[480px] mx-auto text-center relative z-10"
        >
          <div className="relative inline-block mb-5">
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full"
              style={{ background: 'rgba(139,124,248,0.15)', filter: 'blur(20px)' }}
            />
            <span className="relative text-[42px]">🧠</span>
          </div>

          <h2 className="font-['DM_Serif_Display',serif] text-[28px] md:text-[36px] leading-[1.15] tracking-[-0.5px] mb-4">
            <span style={{ color: '#e4e4f4' }}>Ready to think </span>
            <span style={{ color: '#6b6b90' }}>together?</span>
          </h2>
          <p className="text-[14px] leading-[1.75] mb-8" style={{ color: '#6b6b90' }}>
            Join MindPool and get instant access to AI expert panels on any topic.
          </p>
          <button
            onClick={openAuthPrompt}
            className="px-8 py-[15px] border-none rounded-lg font-bold text-[15px] cursor-pointer flex items-center gap-2.5 mx-auto transition-all duration-300"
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
          <p className="text-[11px] mt-3" style={{ color: '#3a3a58' }}>
            Free to use — no credit card required
          </p>
        </motion.div>
      </section>

      {/* ── Footer ── */}
      <footer
        className="py-8 px-6"
        style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
      >
        <div className="max-w-[900px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm">🧠</span>
            <span className="font-['DM_Serif_Display',serif] text-sm" style={{ color: '#6b6b90' }}>
              MindPool
            </span>
          </div>
          <div className="flex items-center gap-6 text-[12px]" style={{ color: '#3a3a58' }}>
            <a href="/terms" className="transition-colors hover:text-text-muted">Terms</a>
            <a href="/privacy" className="transition-colors hover:text-text-muted">Privacy</a>
            <span>&copy; {new Date().getFullYear()} MindPool</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
