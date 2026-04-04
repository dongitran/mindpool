import { motion } from 'framer-motion';
import { HeroSection } from '../components/landing/HeroSection';
import { FeaturesSection } from '../components/landing/FeaturesSection';
import { HowItWorksSection } from '../components/landing/HowItWorksSection';
import { TOPIC_PILLS } from '../constants/topicPills';
import { useAuthStore } from '../stores/authStore';
import { useAppStore } from '../stores/appStore';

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
              <button
                key={pill.label}
                onClick={() => {
                  useAppStore.getState().setInitialSetupTopic(pill.label);
                  useAppStore.getState().setPendingReturnTo('/app/chat/new');
                  openAuthPrompt();
                }}
                className="group px-4 py-2.5 rounded-lg text-[13px] cursor-pointer transition-all duration-300 flex items-center gap-2.5 hover:-translate-y-[1px]"
                style={{
                  background: 'rgba(255,255,255,0.025)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  color: 'rgba(228,228,244,0.55)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(61,255,192,0.3)';
                  e.currentTarget.style.color = 'rgba(61,255,192,0.8)';
                  e.currentTarget.style.boxShadow = '0 4px 20px rgba(61,255,192,0.06)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.07)';
                  e.currentTarget.style.color = 'rgba(228,228,244,0.55)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                <span className="text-base">{pill.icon}</span>
                {pill.label}
              </button>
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
            className="px-8 py-[15px] border-none rounded-lg font-bold text-[15px] cursor-pointer transition-all duration-300 hover:-translate-y-[2px]"
            style={{
              background: 'linear-gradient(135deg, #3dffc0, #2de8a8)',
              color: '#080810',
              fontFamily: "'Sora', sans-serif",
              boxShadow: '0 4px 24px rgba(61,255,192,0.15)',
            }}
          >
            Get Started — Free
          </button>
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
