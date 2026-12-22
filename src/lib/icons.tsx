import {
  AtSign, Award, Bomb, Camera, Clapperboard, Clock, Coins, Crown, Film, Flame, Gamepad2, Gem, Ghost,
  Gift, Heart, Laugh, Medal, MessagesSquare, Mic, MonitorPlay, Music, PartyPopper, Radio, Rocket, Siren,
  ShieldCheck, Skull, Smile, Sparkles, Star, Swords, Target, ThumbsUp, Trophy, Tv, Users, VenetianMask, Video, Zap,
  type LucideIcon,
} from 'lucide-react';

/** Íconos disponibles para las categorías (se eligen desde el panel). */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Trophy, Star, Crown, Medal, Award, Gem, Gift, Coins, Zap, Clock, MessagesSquare, PartyPopper, AtSign,
  Laugh, Smile, Skull, Bomb, Ghost, Siren, VenetianMask, Flame, Heart, Sparkles, Rocket, Target, Swords,
  Gamepad2, Mic, Music, Video, Film, Clapperboard, MonitorPlay, Camera, Tv, Radio, Users, ThumbsUp, ShieldCheck,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = CATEGORY_ICONS[name] ?? Trophy;
  return <Icon className={className} aria-hidden />;
}
