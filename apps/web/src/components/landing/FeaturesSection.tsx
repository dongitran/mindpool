import { motion } from 'framer-motion';

const FEATURES = [
  {
    icon: '⚡',
    title: 'Smart Setup',
    desc: 'Describe your topic — AI auto-selects the most relevant expert panel.',
    accent: '#3dffc0',
  },
  {
    icon: '🙋',
    title: 'Raise Hand Queue',
    desc: 'Agents self-register to speak in order — every voice is heard.',
    accent: '#8b7cf8',
  },
  {
    icon: '🧠',
    title: 'Deep Thinking',
    desc: 'Watch the AI think before it speaks — full reasoning visible.',
    accent: '#ffc46b',
  },
  {
    icon: '📋',
    title: 'Auto Recap',
    desc: 'Auto-synthesizes conclusions and action items when the meeting ends.',
    accent: '#3dffc0',
  },
  {
    icon: '💬',
    title: 'Interactive',
    desc: 'Message directly in the meeting — ask follow-ups or push back.',
    accent: '#8b7cf8',
  },
  {
    icon: '🔄',
    title: 'Real-time Stream',
    desc: 'Watch every agent response stream live, token by token.',
    accent: '#ffc46b',
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.1 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.17, 0.55, 0.55, 1] as const },
  },
};

export function FeaturesSection() {
  return (
    <section className="py-28 md:py-32 px-6 relative">
      {/* Section divider */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[200px] h-px bg-gradient-to-r from-transparent via-border-light to-transparent" />

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-50px' }}
        transition={{ duration: 0.6 }}
        className="text-center mb-16"
      >
        <div
          className="text-[11px] font-semibold uppercase tracking-[3px] mb-4"
          style={{ color: '#3dffc0' }}
        >
          Features
        </div>
        <h2 className="font-['DM_Serif_Display',serif] text-[32px] md:text-[44px] leading-[1.12] tracking-[-0.5px]">
          <span style={{ color: '#e4e4f4' }}>Everything you need for</span>
          <br />
          <span style={{ color: '#6b6b90' }}>meaningful AI discussions</span>
        </h2>
      </motion.div>

      {/* Cards grid */}
      <motion.div
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-[920px] mx-auto"
        variants={containerVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
      >
        {FEATURES.map((f) => (
          <motion.div key={f.title} variants={itemVariants} className="h-full">
            <div
              className="group relative p-6 rounded-xl cursor-default transition-all duration-500 hover:-translate-y-[2px] h-full"
              style={{
                background: 'rgba(255,255,255,0.02)',
                border: '1px solid rgba(255,255,255,0.06)',
              }}
            >
              {/* Hover glow */}
              <div
                className="absolute -inset-1 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none"
                style={{
                  background: `radial-gradient(300px circle at 50% 50%, ${f.accent}08, transparent 70%)`,
                  filter: 'blur(8px)',
                }}
              />

              {/* Icon */}
              <div
                className="relative w-10 h-10 rounded-lg flex items-center justify-center text-lg mb-4"
                style={{
                  background: `${f.accent}0a`,
                  border: `1px solid ${f.accent}15`,
                }}
              >
                {f.icon}
              </div>

              {/* Title */}
              <h3
                className="relative text-[15px] font-semibold mb-2"
                style={{ color: 'rgba(228,228,244,0.9)' }}
              >
                {f.title}
              </h3>

              {/* Description */}
              <p
                className="relative text-[13px] leading-[1.7]"
                style={{ color: 'rgba(107,107,144,0.85)' }}
              >
                {f.desc}
              </p>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}
