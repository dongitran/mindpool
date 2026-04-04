import { motion, useInView } from 'framer-motion';
import { useRef } from 'react';

const STEPS = [
  {
    num: '01',
    title: 'Describe your topic',
    desc: 'Chat with MindX — describe the topic you want to explore.',
    accent: '#3dffc0',
  },
  {
    num: '02',
    title: 'AI picks experts',
    desc: 'MindX assembles a panel of 3–5 specialized AI agents.',
    accent: '#8b7cf8',
  },
  {
    num: '03',
    title: 'Watch them discuss',
    desc: 'Agents debate and challenge each other in real time — jump in anytime.',
    accent: '#3dffc0',
  },
  {
    num: '04',
    title: 'Get the recap',
    desc: 'MindX synthesizes conclusions and key action items.',
    accent: '#ffc46b',
  },
];

export function HowItWorksSection() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section ref={ref} className="py-28 md:py-36 px-6 relative overflow-hidden">
      {/* Subtle grid background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.018) 1px, transparent 1px),' +
            'linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px)',
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 60% 50% at 50% 40%, black 10%, transparent 70%)',
          WebkitMaskImage: 'radial-gradient(ellipse 60% 50% at 50% 40%, black 10%, transparent 70%)',
        }}
      />

      {/* Ambient glow */}
      <div
        className="absolute top-[30%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] pointer-events-none"
        style={{ background: 'radial-gradient(ellipse, rgba(139,124,248,0.035) 0%, transparent 65%)' }}
      />

      {/* Section divider */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[200px] h-px bg-gradient-to-r from-transparent via-border-light to-transparent" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.7 }}
        className="text-center mb-20 md:mb-24 relative z-10"
      >
        <div
          className="text-[11px] font-semibold uppercase tracking-[4px] mb-5"
          style={{ color: '#8b7cf8' }}
        >
          How it works
        </div>
        <h2 className="font-['DM_Serif_Display',serif] text-[34px] md:text-[48px] leading-[1.12] tracking-[-0.5px]">
          <span style={{ color: '#e4e4f4' }}>From question to insights</span>
          <br />
          <span style={{ color: '#6b6b90' }}>in under a minute</span>
        </h2>
      </motion.div>

      {/* Desktop horizontal */}
      <div className="hidden md:block max-w-[960px] mx-auto relative z-10">
        {/* ── Beam ── */}
        <div className="relative h-12 mb-14">
          <div className="absolute top-1/2 -translate-y-1/2 left-[12.5%] right-[12.5%]">
            {/* Track */}
            <div className="h-px" style={{ background: 'rgba(255,255,255,0.06)' }} />

            {/* Animated gradient fill */}
            <motion.div
              className="absolute inset-0 h-px origin-left"
              style={{ background: 'linear-gradient(90deg, #3dffc0, #8b7cf8, #3dffc0, #ffc46b)' }}
              initial={{ scaleX: 0 }}
              animate={inView ? { scaleX: 1 } : {}}
              transition={{ duration: 1.4, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Wide soft glow */}
            <motion.div
              className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-6 origin-left"
              style={{
                background: 'linear-gradient(90deg, rgba(61,255,192,0.12), rgba(139,124,248,0.12), rgba(61,255,192,0.12), rgba(255,196,107,0.12))',
                filter: 'blur(10px)',
              }}
              initial={{ scaleX: 0, opacity: 0 }}
              animate={inView ? { scaleX: 1, opacity: 1 } : {}}
              transition={{ duration: 1.4, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
            />

            {/* Shimmer sweep */}
            <motion.div
              className="absolute inset-0 h-2 top-1/2 -translate-y-1/2 overflow-hidden"
              initial={{ opacity: 0 }}
              animate={inView ? { opacity: 1 } : {}}
              transition={{ delay: 2 }}
            >
              <motion.div
                className="h-full w-[20%]"
                style={{
                  background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent)',
                  filter: 'blur(2px)',
                }}
                animate={{ x: ['-100%', '600%'] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: 'linear', repeatDelay: 5 }}
              />
            </motion.div>
          </div>

          {/* Nodes on beam */}
          <div className="absolute inset-0 grid grid-cols-4">
            {STEPS.map((step, i) => (
              <div key={step.num} className="flex items-center justify-center">
                <motion.div className="relative">
                  {/* Outer ring glow */}
                  <motion.div
                    className="absolute -inset-3 rounded-full"
                    style={{ background: `radial-gradient(circle, ${step.accent}18, transparent 70%)` }}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={inView ? { scale: 2.5, opacity: 1 } : {}}
                    transition={{ duration: 1, delay: 0.5 + i * 0.2 }}
                  />
                  {/* Core dot */}
                  <motion.div
                    className="relative w-[10px] h-[10px] rounded-full z-10"
                    style={{
                      background: step.accent,
                      boxShadow: `0 0 10px ${step.accent}50, 0 0 24px ${step.accent}20`,
                    }}
                    initial={{ scale: 0 }}
                    animate={inView ? { scale: 1 } : {}}
                    transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.4 + i * 0.2 }}
                  />
                </motion.div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Step content ── */}
        <div className="grid grid-cols-4 gap-5">
          {STEPS.map((step, i) => (
            <motion.div
              key={step.num}
              className="text-center group"
              initial={{ opacity: 0, y: 28 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.6, delay: 0.5 + i * 0.15, ease: [0.17, 0.55, 0.55, 1] as const }}
            >
              {/* Glowing number */}
              <div className="relative inline-block mb-5">
                <div
                  className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full opacity-25 group-hover:opacity-50 transition-opacity duration-700"
                  style={{ background: step.accent, filter: 'blur(18px)' }}
                />
                <span
                  className="relative font-['DM_Serif_Display',serif] text-[56px] leading-none font-bold select-none"
                  style={{
                    background: `linear-gradient(180deg, ${step.accent}, ${step.accent}25)`,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {step.num}
                </span>
              </div>

              {/* Accent bar */}
              <motion.div
                className="w-5 h-[2px] mx-auto mb-5 rounded-full"
                style={{ background: step.accent, opacity: 0.4 }}
                initial={{ scaleX: 0 }}
                animate={inView ? { scaleX: 1 } : {}}
                transition={{ duration: 0.4, delay: 0.7 + i * 0.15 }}
              />

              {/* Title */}
              <h3
                className="text-[15px] font-semibold mb-2.5 tracking-[-0.1px]"
                style={{ color: 'rgba(228,228,244,0.92)' }}
              >
                {step.title}
              </h3>

              {/* Description */}
              <p
                className="text-[13px] leading-[1.75] mx-auto max-w-[200px]"
                style={{ color: 'rgba(107,107,144,0.85)' }}
              >
                {step.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Mobile vertical */}
      <div className="md:hidden max-w-[380px] mx-auto relative z-10">
        <div className="relative">
          {/* Vertical line */}
          <div
            className="absolute left-[15px] top-2 bottom-2 w-px"
            style={{ background: 'rgba(255,255,255,0.06)' }}
          />
          <motion.div
            className="absolute left-[15px] top-2 bottom-2 w-px origin-top"
            style={{ background: 'linear-gradient(to bottom, #3dffc0, #8b7cf8, #3dffc0, #ffc46b)' }}
            initial={{ scaleY: 0 }}
            animate={inView ? { scaleY: 1 } : {}}
            transition={{ duration: 1.5, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          />
          {/* Vertical glow */}
          <motion.div
            className="absolute left-[10px] top-2 bottom-2 w-[10px] origin-top"
            style={{
              background: 'linear-gradient(to bottom, rgba(61,255,192,0.1), rgba(139,124,248,0.1), rgba(255,196,107,0.1))',
              filter: 'blur(6px)',
            }}
            initial={{ scaleY: 0, opacity: 0 }}
            animate={inView ? { scaleY: 1, opacity: 1 } : {}}
            transition={{ duration: 1.5, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Steps */}
          <div className="space-y-10 pl-12">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.num}
                className="relative"
                initial={{ opacity: 0, x: -16 }}
                animate={inView ? { opacity: 1, x: 0 } : {}}
                transition={{ duration: 0.5, delay: 0.4 + i * 0.15 }}
              >
                {/* Node */}
                <motion.div
                  className="absolute top-[7px] z-10"
                  style={{ left: '-33px' }}
                  initial={{ scale: 0 }}
                  animate={inView ? { scale: 1 } : {}}
                  transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 0.4 + i * 0.2 }}
                >
                  <div
                    className="w-[10px] h-[10px] rounded-full"
                    style={{
                      background: step.accent,
                      boxShadow: `0 0 8px ${step.accent}40`,
                    }}
                  />
                </motion.div>

                {/* Number */}
                <div
                  className="font-['DM_Serif_Display',serif] text-[32px] leading-none font-bold mb-1.5"
                  style={{
                    background: `linear-gradient(180deg, ${step.accent}, ${step.accent}30)`,
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                  }}
                >
                  {step.num}
                </div>

                {/* Title */}
                <h3 className="text-[15px] font-semibold mb-1.5" style={{ color: 'rgba(228,228,244,0.9)' }}>
                  {step.title}
                </h3>

                {/* Description */}
                <p className="text-[13px] leading-[1.7]" style={{ color: 'rgba(107,107,144,0.85)' }}>
                  {step.desc}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
