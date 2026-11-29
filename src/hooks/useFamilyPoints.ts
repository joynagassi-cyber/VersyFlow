/**
 * useFamilyPoints — les points de la famille, calculés sur des données réelles.
 *
 * Sources (aucune donnée inventée) :
 *  1. les enregistrements de mémorisation **locaux** du profil actif
 *     (`getMemorizationService().getAllMemorized()`), qui donnent les étapes
 *     et les passages terminés ;
 *  2. les défis de la famille (`useFamilyRoomStore`), qui donnent le bonus.
 *
 * Le barème appliqué est celui du kit, isolé dans `src/services/family-scoring.ts`
 * et testé séparément. Quand le service de mémorisation n'est pas disponible
 * les contributions de défis restent disponibles mais `versesAvailable` vaut
 * false. Une lecture réussie vide vaut zéro ; une lecture impossible ne vaut
 * pas zéro mesuré. Aucun total n’est exposé hors session/profil/famille.
 */

import { useEffect, useMemo, useState } from 'react';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useFamilyRoomStore } from '@/store/family-room-store';
import { getMemorizationService } from '@/services/memorization-service-factory';
import {
  levelFor,
  pointsForChallenge,
  pointsForRecords,
} from '@/services/family-scoring';
import type { LevelInfo } from '@/services/family-scoring';

export interface FamilyPointsSummary {
  available: boolean;
  versesAvailable: boolean;
  /** Points issus des versets mémorisés. */
  fromVerses: number;
  /** Points issus des défis de la famille. */
  fromChallenges: number;
  total: number;
  level: LevelInfo;
  verseCount: number;
  masteredCount: number;
  /** Détail par défi, pour les écrans qui listent les contributions. */
  challengePoints: { id: string; title: string; points: number }[];
}

const EMPTY: FamilyPointsSummary = {
  available: false,
  versesAvailable: false,
  fromVerses: 0,
  fromChallenges: 0,
  total: 0,
  level: levelFor(0),
  verseCount: 0,
  masteredCount: 0,
  challengePoints: [],
};

export function useFamilyPoints(
  familyId: string | null,
  me: string,
): FamilyPointsSummary {
  const { activeProfile, isAuthenticated } = useActiveProfile();
  const profileId = activeProfile?.id ?? null;
  const challenges = useFamilyRoomStore((s) => s.challenges);

  const [verseStats, setVerseStats] = useState<{
    profileId: string | null;
    available: boolean;
    points: number;
    count: number;
    mastered: number;
  }>({ profileId: null, available: false, points: 0, count: 0, mastered: 0 });

  useEffect(() => {
    let cancelled = false;
    if (!profileId || !isAuthenticated) {
      setVerseStats({
        profileId,
        available: false,
        points: 0,
        count: 0,
        mastered: 0,
      });
      return;
    }
    void (async () => {
      try {
        const service = getMemorizationService(profileId);
        const records = await service.getAllMemorized();
        if (cancelled) return;
        const mastered = records.filter((r) => r.status === 'mastered').length;
        setVerseStats({
          profileId,
          available: true,
          points: pointsForRecords(records),
          count: records.length,
          mastered,
        });
      } catch {
        if (!cancelled)
          setVerseStats({
            profileId,
            available: false,
            points: 0,
            count: 0,
            mastered: 0,
          });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileId, isAuthenticated]);

  return useMemo(() => {
    if (!isAuthenticated || !profileId || !familyId || !me.trim()) return EMPTY;
    const currentStats =
      verseStats.profileId === profileId
        ? verseStats
        : { available: false, points: 0, count: 0, mastered: 0 };
    const mine = challenges.filter(
      (c) => c.familyId === familyId && c.participants.includes(me),
    );
    const challengePoints = mine.map((c) => ({
      id: c.id,
      title: c.title,
      points: pointsForChallenge(c, me),
    }));
    const fromChallenges = challengePoints.reduce(
      (sum, c) => sum + c.points,
      0,
    );

    if (!currentStats.available && challengePoints.length === 0) return EMPTY;

    const total = currentStats.points + fromChallenges;
    return {
      available: true,
      versesAvailable: currentStats.available,
      fromVerses: currentStats.points,
      fromChallenges,
      total,
      level: levelFor(total),
      verseCount: currentStats.count,
      masteredCount: currentStats.mastered,
      challengePoints,
    };
  }, [challenges, familyId, me, verseStats, profileId, isAuthenticated]);
}
