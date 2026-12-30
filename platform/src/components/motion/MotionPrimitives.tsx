'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useSpring,
  useTransform
} from 'motion/react';

export const BC_EASE = [0.22, 1, 0.36, 1] as const;

export const BC_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8
};

export const BC_CARD_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 26
};

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ ease: BC_EASE, duration: 0.45 }}>
      {children}
    </MotionConfig>
  );
}

const PUBLIC_TRANSITION_ROUTES = new Set(['/', '/work', '/pricing', '/start']);

export function RouteTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const shouldAnimate = PUBLIC_TRANSITION_ROUTES.has(pathname);

  if (!shouldAnimate) {
    return <>{children}</>;
  }

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: BC_EASE }}
      className="w-full"
    >
      {children}
    </motion.div>
  );
}

export function Reveal({
  children,
  className = '',
  delay = 0,
  y = 18,
  immediate = false
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  immediate?: boolean;
}) {
  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, y }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.52, delay, ease: BC_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.52, delay, ease: BC_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerGrid({
  children,
  className = '',
  stagger = 0.065,
  delay = 0,
  immediate = false
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
  immediate?: boolean;
}) {
  const variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: stagger,
        delayChildren: delay
      }
    }
  };

  if (immediate) {
    return (
      <motion.div
        variants={variants}
        initial="hidden"
        animate="visible"
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={variants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className = '',
  y = 18
}: {
  children: React.ReactNode;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.48, ease: BC_EASE }
        }
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function HoverLift({
  children,
  className = '',
  y = -4
}: {
  children: React.ReactNode;
  className?: string;
  y?: number;
}) {
  return (
    <motion.div
      whileHover={{ y }}
      whileTap={{ scale: 0.99 }}
      transition={BC_CARD_SPRING}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function AnimatedPrice({
  value,
  prefix = '£',
  suffix = '',
  className = ''
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const spring = useSpring(value, {
    stiffness: 220,
    damping: 26,
    mass: 0.6
  });

  React.useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  const display = useTransform(spring, (latest) => `${prefix}${Math.round(latest)}${suffix}`);

  return <motion.span className={`tabular-nums ${className}`}>{display}</motion.span>;
}

export { AnimatePresence, motion };
