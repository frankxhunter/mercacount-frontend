import { Member } from './index';
import { initialOf, memberColor } from './format';

export interface MemberView { userId: number; name: string; initial: string; color: string; email: string; joinedAt: string; }

/** Colores por posición en la lista de miembros ordenada por joinedAt, en bucle (5.2). */
export function toMemberViews(members: Member[]): MemberView[] {
  return [...members]
    .sort((a, b) => a.joinedAt.localeCompare(b.joinedAt))
    .map((m, i) => ({
      userId: m.userId, email: m.email, joinedAt: m.joinedAt,
      name: m.displayName?.trim() || m.email.split('@')[0],
      initial: initialOf(m.displayName, m.email), color: memberColor(i),
    }));
}
