import { WelcomeStory } from '@/components/onboarding/WelcomeStory';

/**
 * Accueil d'onboarding — la séquence animée, puis les étapes existantes.
 *
 * Le parcours ne change pas : cette page reste publique, « Préparer mon
 * espace » mène à `/auth/signup`, « J'ai déjà un espace » à `/auth/login` ;
 * la suite (langue, traduction, rythme) est inchangée.
 */
export default function WelcomeScreen() {
  // `screen-column` déclare la mesure de lecture du contrat C11 ; la règle
  // `.welcome-screen` la neutralise : l'intro garde sa composition plein écran.
  return (
    <div className="screen-column welcome-screen">
      <WelcomeStory />
    </div>
  );
}
