import { useState } from 'react';
import type { FamilyMemberView } from './useFamilyRoom';
/** Names remain the legacy persistence key. Ambiguous names cannot be selected. */
export function useFamilyParticipants(members: FamilyMemberView[]) {
  const [excluded, setExcluded] = useState<string[]>([]);
  const eligible = members.filter(
    (member) =>
      member.hasProfile &&
      !!member.name.trim() &&
      members.filter((other) => other.name === member.name).length === 1,
  );
  const selected = eligible.filter(
    (member) => !excluded.includes(member.accountId),
  );
  const toggle = (id: string) =>
    setExcluded((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : [...previous, id],
    );
  return { eligible, selected, toggle };
}
