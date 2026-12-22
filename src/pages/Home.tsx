import Hero from '../sections/Hero';
import CategoriesSection from '../sections/CategoriesSection';
import VotingSection from '../sections/VotingSection';
import ModsSection from '../sections/ModsSection';
import WinnersSection from '../sections/WinnersSection';
import AboutSection from '../sections/AboutSection';
import { useVotingFinished } from '../lib/voteState';

export default function Home() {
  // Los ganadores se muestran en la home recién cuando terminan las votaciones.
  const votingFinished = useVotingFinished();
  return (
    <>
      <Hero />
      <AboutSection />
      <CategoriesSection />
      <VotingSection />
      <ModsSection />
      {votingFinished && <WinnersSection />}
    </>
  );
}
