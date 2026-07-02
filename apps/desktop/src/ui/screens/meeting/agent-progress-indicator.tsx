import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export function AgentProgressIndicator({ stages }: { stages: string[] }) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setStageIdx((i) => (i < stages.length - 1 ? i + 1 : i));
    }, 3500);
    return () => clearInterval(interval);
  }, [stages.length]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
      <Loader2 size={32} className="animate-spin text-nexus-blue" />
      <div className="flex flex-col items-center gap-2">
        <AnimatePresence mode="wait">
          <motion.p
            key={stageIdx}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.3 }}
            className="text-center text-sm font-medium text-fg-primary"
          >
            {stages[stageIdx]}
          </motion.p>
        </AnimatePresence>
        <div className="mt-2 flex gap-1">
          {stages.map((_, i) => (
            <div
              key={i}
              className={`h-1 w-5 rounded-full transition-colors ${
                i <= stageIdx ? 'bg-nexus-blue' : 'bg-border-subtle'
              }`}
            />
          ))}
        </div>
      </div>
      <p className="max-w-xs text-center text-xs text-fg-tertiary">
        The agent is processing your transcript segment by segment, then composing the final
        minutes.
      </p>
    </div>
  );
}
