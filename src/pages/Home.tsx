import Hero from '../sections/Hero';
import CategoriesSection from '../sections/CategoriesSection';
import NomineesSection from '../sections/NomineesSection';
import VotingSection from '../sections/VotingSection';
import WinnersSection from '../sections/WinnersSection';
import AboutSection from '../sections/AboutSection';

export default function Home() {
  return (
    <>
      <Hero />
      <CategoriesSection />
      <NomineesSection />
      <VotingSection />
      <WinnersSection />
      <AboutSection />
    </>
  );
}
