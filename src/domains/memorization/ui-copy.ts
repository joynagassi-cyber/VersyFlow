/**
 * Localized Pedagogical & Accompaniment Copy (`fr` / `en`)
 *
 * Lives in a pure `.ts` module so JSX components never inline raw strings
 * or uncatalogued `t(...)` keys, keeping the 45-locale release gate intact.
 */

export type UiLocale = 'fr' | 'en';

export function resolveUiLocale(lang?: string | null): UiLocale {
  if (!lang) return 'fr';
  return lang.toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

export function getMemorizationModeCopy(lang?: string | null) {
  const locale = resolveUiLocale(lang);
  if (locale === 'fr') {
    return {
      recommendedTag: 'Conseillé',
      anchorInitialCta: 'Enregistrer ce premier contact (FSRS)',
      anchorInitialSaved: 'Premier ancrage enregistré dans votre suivi espacé.',
      maskRatePrompt: 'Ancrer cet exercice dans votre révision espacée',
      maskSaved: 'Progression et mots fragiles enregistrés.',
      repeatedWordNotice: (count: number) =>
        count === 1
          ? "1 occurrence d'un mot répété a glissé — elle sera ciblée en priorité au prochain masquage."
          : `${count} occurrences de mots répétés ont glissé — elles seront ciblées en priorité.`,
      writeSaved: 'Restitution et mémoire espacée mises à jour.',
      initialsTitle: 'Rappel par initiales',
      initialsTab: 'Initiales',
      initialsPrompt:
        'Récitez à voix haute, puis affichez le texte pour vous comparer.',
      initialsHint: 'La charpente du verset : première lettre de chaque mot.',
      initialsReveal: 'Afficher le texte',
      initialsHide: 'Masquer le texte',
      initialsWords: (count: number) => (count === 1 ? '1 mot' : `${count} mots`),
      initialsSaved: 'Rappel guidé enregistré dans votre suivi espacé.',
      initialsPedagogy: 'Repères du mode Initiales',
      initialsScoreFsrs:
        'Planification FSRS — votre auto-évaluation fixe l’intervalle, vous gardez la main.',
      cardsSessionLabel: (count: number) =>
        count === 1 ? 'Carte du passage · 1 mot' : `Carte du passage · ${count} mots`,
      heatWordsTitle: 'Mots à risque',
      heatWordsSource:
        'Signal tiré de vos essais sur ce passage : ni note, ni jugement.',
      heatWordsEmpty: 'Tous les mots signalés sont marqués comme maîtrisés.',
      heatWordsAck: 'Maîtrisé',
      heatWordsRestore: 'Rétablir',
      heatWordsNothingSaved: 'Impossible d’enregistrer pour l’instant — réessayez.',
      heatWordsHiddenCount: (count: number) =>
        count === 1 ? '1 mot masqué de la liste' : `${count} mots masqués de la liste`,
      standaloneSaved: 'Révision enregistrée dans votre courbe de mémoire.',
      gentleQueueBadge: 'Accompagnement bienveillant',
      fullQueueSecondary: (total: number) => `Ou parcourir toute la file (${total})`,
      gentleSessionBanner: (shown: number, total: number) =>
        `Reprise douce : ${shown} versets choisis sur ${total} pour avancer sereinement.`,
      adaptiveSectionTitle: 'Accompagnement intelligent & relances espacées',
      adaptiveSectionSubtitle:
        'Pensé pour la vraie vie : si vous manquez quelques jours, les rappels s’espacent au lieu de s’accumuler.',
      adaptiveEnabledLabel: 'Rappels intelligents adaptés au rythme réel',
      adaptiveTimeLabel: 'Heure calme préférée',
      adaptiveTestCta: 'Tester un rappel bienveillant',
      adaptiveTestSentNative: 'Rappel bienveillant programmé sur votre appareil.',
      adaptiveTestSentWeb: 'Notification locale envoyée dans votre navigateur.',
      adaptiveTestSentPreview: 'Aperçu du rappel affiché ci-dessous.',
      adaptiveQuietHoursNote:
        'Protection sommeil active : aucune relance automatique entre 21h00 et 07h30.',
      adaptiveWebLimitationNote:
        'Navigateur Web : les rappels locaux se déclenchent tant que cet onglet reste ouvert ; les notifications en arrière-plan (navigateur fermé) nécessitent l’application mobile.',
      adaptiveNextLabel: 'Prochain accompagnement prévu',
      adaptiveNextWebLabel: 'Prochain rappel (onglet ouvert)',
      adaptivePausedLabel: 'Rappels en pause — vous gardez la main à tout moment.',
      notificationsCompanionTitle: 'Votre compagnon de mémoire',
      notificationsStartGentle: 'Démarrer en douceur',
      notificationsAdjustRhythm: 'Ajuster mon rythme de rappel',
      notificationsSpacedRuleTitle: 'Zéro culpabilité en cas d’oubli',
      notificationsSpacedRuleBody:
        "L'oubli fait partie du chemin : vos relances ralentissent d'elles-mêmes quand la semaine est chargée et reprennent dès votre retour.",
      notificationsTodayDoneBadge: 'Pratique du jour accomplie — soirée paisible',
      cadenceLabel: 'Rythme des rappels',
      cadenceAdaptiveLabel: 'Adapté à vos oublis',
      cadenceWeeklyLabel: 'Jours choisis',
      weeklyPausedByGlobalNote:
        'Rappels généraux désactivés : votre planning hebdomadaire est conservé, mais aucune notification ne sera émise tant que l’interrupteur général reste désactivé.',
      weeklyDeferredHorizonNote:
        'Après une séance, un rappel du jour glisse à la semaine suivante (52 semaines d’avance au plus, 64 rappels programmés).',
      weeklyCapacityPartial: (scheduled: number, requested: number) =>
        `Programmation partielle : ${scheduled} créneau${scheduled > 1 ? 'x' : ''} sur ${requested} programmé${scheduled > 1 ? 's' : ''} sur l’appareil (plafond mobile de 64 notifications atteint). Les créneaux restants reprendront automatiquement dès qu’une place se libère.`,
      weeklyCapacityUnscheduled: (requested: number) =>
        `Plafond mobile de 64 notifications atteint : aucun des ${requested} créneau${requested > 1 ? 'x' : ''} n’a pu être programmé immédiatement. Votre planning est conservé et reprendra automatiquement dès qu’une place se libère.`,
      weeklyCapacityHorizonReduced: (weeks: number) =>
        `Planning enregistré avec horizon hors ligne réduit (${weeks} sem. préprogrammée${weeks > 1 ? 's' : ''} sous le plafond mobile de 64 notifications) ; la récurrence permanente reprendra automatiquement dès le créneau du jour passé.`,
      adaptiveCapacityWarning: (scheduled: number, requested: number) =>
        `Capacité mobile limitée (plafond de 64 notifications) : ${scheduled} rappel${scheduled > 1 ? 's' : ''} programmé${scheduled > 1 ? 's' : ''} sur ${requested} demandé${requested > 1 ? 's' : ''}. La reprise complète s’effectuera automatiquement dès qu’une place se libère.`,
    };
  }

  return {
    recommendedTag: 'Suggested',
    anchorInitialCta: 'Log this initial reading (FSRS)',
    anchorInitialSaved: 'Initial anchor saved to your spaced schedule.',
    maskRatePrompt: 'Save this recall to your spaced schedule',
    maskSaved: 'Progress and fragile word occurrences saved.',
    repeatedWordNotice: (count: number) =>
      count === 1
        ? '1 occurrence of a repeated word slipped — it will be prioritized next time.'
        : `${count} repeated-word occurrences slipped — they will be prioritized next time.`,
    writeSaved: 'Written recall and spaced schedule updated.',
    initialsTitle: 'Recall from initials',
    initialsTab: 'Initials',
    initialsPrompt: 'Recite out loud, then reveal the text to compare.',
    initialsHint: 'The verse’s scaffolding: the first letter of every word.',
    initialsReveal: 'Reveal the text',
    initialsHide: 'Hide the text',
    initialsWords: (count: number) => (count === 1 ? '1 word' : `${count} words`),
    initialsSaved: 'Guided recall saved to your spaced schedule.',
    initialsPedagogy: 'Initials mode cues',
    initialsScoreFsrs:
      'FSRS scheduling — your self-rating sets the interval, you stay in control.',
    cardsSessionLabel: (count: number) =>
      count === 1 ? 'Passage card · 1 word' : `Passage card · ${count} words`,
    heatWordsTitle: 'Words at risk',
    heatWordsSource: 'Signal from your own attempts on this passage: no grade, no judgement.',
    heatWordsEmpty: 'Every flagged word is marked as mastered.',
    heatWordsAck: 'Mastered',
    heatWordsRestore: 'Restore',
    heatWordsNothingSaved: 'Could not save right now — please try again.',
    heatWordsHiddenCount: (count: number) =>
      count === 1 ? '1 word hidden from the list' : `${count} words hidden from the list`,
    standaloneSaved: 'Review saved to your memory curve.',
    gentleQueueBadge: 'Gentle accompaniment',
    fullQueueSecondary: (total: number) => `Or review the full queue (${total})`,
    gentleSessionBanner: (shown: number, total: number) =>
      `Gentle start: ${shown} priority verses selected out of ${total} at a calm pace.`,
    adaptiveSectionTitle: 'Intelligent accompaniment & spaced follow-ups',
    adaptiveSectionSubtitle:
      'Designed for real life: if you miss a few days, reminders space themselves out instead of piling up.',
    adaptiveEnabledLabel: 'Smart reminders adapted to your real pace',
    adaptiveTimeLabel: 'Preferred quiet hour',
    adaptiveTestCta: 'Preview a gentle reminder',
    adaptiveTestSentNative: 'Gentle local reminder scheduled on your device.',
    adaptiveTestSentWeb: 'Local browser notification delivered.',
    adaptiveTestSentPreview: 'Gentle reminder preview shown below.',
    adaptiveQuietHoursNote:
      'Quiet-hours guard active: no automatic follow-ups between 21:00 and 07:30.',
    adaptiveWebLimitationNote:
      'Web browser: local reminders trigger while this tab remains open; background notifications when closed require the mobile app.',
    adaptiveNextLabel: 'Next scheduled check-in',
    adaptiveNextWebLabel: 'Next check-in (while tab stays open)',
    adaptivePausedLabel: 'Reminders paused — resume whenever you wish.',
    notificationsCompanionTitle: 'Your memory companion',
    notificationsStartGentle: 'Ease in gently',
    notificationsAdjustRhythm: 'Adjust my reminder rhythm',
    notificationsSpacedRuleTitle: 'Zero guilt when life gets busy',
    notificationsSpacedRuleBody:
      'Forgetting is part of learning: follow-ups naturally slow down during busy weeks and reset the moment you return.',
    notificationsTodayDoneBadge: 'Today’s practice complete — peaceful evening',
    cadenceLabel: 'Reminder rhythm',
    cadenceAdaptiveLabel: 'Adapts to missed days',
    cadenceWeeklyLabel: 'Chosen days',
    weeklyPausedByGlobalNote:
      'Global reminders are off: your weekly schedule is saved locally, and no notifications will fire while the master switch is disabled.',
    weeklyDeferredHorizonNote:
      'After a session, the same-day reminder moves to the next week (up to 52 weeks ahead, 64 reminders scheduled).',
    weeklyCapacityPartial: (scheduled: number, requested: number) =>
      `Partial schedule: ${scheduled} of ${requested} weekly slot${requested === 1 ? '' : 's'} scheduled on this device (64-notification mobile limit reached). Remaining slots will resume automatically as space frees up.`,
    weeklyCapacityUnscheduled: (requested: number) =>
      `64-notification mobile limit reached: 0 of ${requested} weekly slot${requested === 1 ? '' : 's'} could be scheduled right now. Your plan is saved and will resume automatically as space frees up.`,
    weeklyCapacityHorizonReduced: (weeks: number) =>
      `Schedule saved with a reduced offline horizon (${weeks} pre-scheduled week${weeks === 1 ? '' : 's'} within the 64-notification mobile limit); permanent recurrence will resume automatically once today’s slot passes.`,
    adaptiveCapacityWarning: (scheduled: number, requested: number) =>
      `Limited mobile queue capacity (64-notification cap): ${scheduled} of ${requested} requested reminder${requested === 1 ? '' : 's'} scheduled. Full coverage will resume automatically as space frees up.`,
  };
}
