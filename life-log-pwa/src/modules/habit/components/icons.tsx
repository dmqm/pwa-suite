import {
  BookOpen,
  Brain,
  ChartNoAxesColumn,
  Check,
  Clock,
  Coffee,
  Droplet,
  Dumbbell,
  Flame,
  Gift,
  Heart,
  Moon,
  Music,
  Pencil,
  Smile,
  SquareCheck,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';

/** 旧小日常图标 id 到 lucide-react 的映射（id 同时是备份/存档里的持久化值，不可改名）。 */
const ICON_MAP: Record<string, LucideIcon> = {
  'check-square': SquareCheck,
  'bar-chart': ChartNoAxesColumn,
  check: Check,
  x: X,
  flame: Flame,
  edit: Pencil,
  sun: Sun,
  coffee: Coffee,
  moon: Moon,
  clock: Clock,
  droplet: Droplet,
  book: BookOpen,
  brain: Brain,
  dumbbell: Dumbbell,
  heart: Heart,
  smile: Smile,
  gift: Gift,
  music: Music,
};

interface HabitIconProps {
  name: string;
  className?: string;
  strokeWidth?: number;
}

export function HabitIcon({ name, className = '', strokeWidth = 2 }: HabitIconProps) {
  const Icon = ICON_MAP[name];
  if (!Icon) return null;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
