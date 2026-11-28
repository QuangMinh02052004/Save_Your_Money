import {
  Baby,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  CircleEllipsis,
  CirclePlus,
  Coffee,
  Dog,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HandCoins,
  HeartPulse,
  House,
  Music,
  PiggyBank,
  Pill,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { CategoryIcon as IconName } from '@/lib/schemas/category'
import { cn } from '@/lib/utils'

export const ICONS: Record<IconName, LucideIcon> = {
  utensils: Utensils,
  coffee: Coffee,
  car: Car,
  bus: Bus,
  fuel: Fuel,
  house: House,
  receipt: Receipt,
  zap: Zap,
  wifi: Wifi,
  smartphone: Smartphone,
  'gamepad-2': Gamepad2,
  film: Film,
  music: Music,
  'heart-pulse': HeartPulse,
  pill: Pill,
  'graduation-cap': GraduationCap,
  'book-open': BookOpen,
  'shopping-bag': ShoppingBag,
  shirt: Shirt,
  gift: Gift,
  baby: Baby,
  dog: Dog,
  plane: Plane,
  dumbbell: Dumbbell,
  wallet: Wallet,
  'trending-up': TrendingUp,
  'piggy-bank': PiggyBank,
  briefcase: Briefcase,
  'hand-coins': HandCoins,
  'circle-ellipsis': CircleEllipsis,
  'circle-plus': CirclePlus,
}

export function CategoryIcon({
  icon,
  color,
  size = 'md',
  className,
}: {
  icon: IconName | string
  color: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const Icon = ICONS[icon as IconName] ?? CircleEllipsis
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full',
        size === 'sm' && 'size-8',
        size === 'md' && 'size-10',
        size === 'lg' && 'size-12',
        className,
      )}
      style={{ backgroundColor: `${color}22`, color }}
      aria-hidden
    >
      <Icon className={size === 'sm' ? 'size-4' : 'size-5'} />
    </span>
  )
}
