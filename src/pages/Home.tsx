import Hero from '../sections/Hero';
import CategoriesSection from '../sections/CategoriesSection';
import NomineesSection from '../sections/NomineesSection';
import VotingSection from '../sections/VotingSection';
import WinnersSection from '../sections/WinnersSection';
import AboutSection from '../sections/AboutSection';
import { useVotingFinished } from '../lib/voteState';

export default function Home() {
  // Los ganadores se muestran en la home recién cuando terminan las votaciones.
  const votingFinished = useVotingFinished();
  return (
    <>
      <Hero />
      <CategoriesSection />
      <NomineesSection />
      <VotingSection />
      {votingFinished && <WinnersSection />}
      <AboutSection />
    </>
  );
}
