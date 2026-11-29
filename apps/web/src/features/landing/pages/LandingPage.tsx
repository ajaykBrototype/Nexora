import React from 'react';
import { LandingNavbar } from '../components/LandingNavbar';
import { LandingHero } from '../components/LandingHero';
import { LandingCategories } from '../components/LandingCategories';
import { LandingCompanies } from '../components/LandingCompanies';
import { LandingOpenings } from '../components/LandingOpenings';
import { LandingAiCopilot } from '../components/LandingAiCopilot';
import { LandingTestimonials } from '../components/LandingTestimonials';
import { LandingFooter } from '../components/LandingFooter';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#0b0f17] text-white flex flex-col selection:bg-[#00F5A0]/20 selection:text-[#00F5A0]">
      {/* Top Navigation */}
      <LandingNavbar />

      {/* Main Content Sections */}
      <main className="flex-1">
        <LandingHero />
        <LandingCategories />
        <LandingCompanies />
        <LandingOpenings />
        <LandingAiCopilot />
        <LandingTestimonials />
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
};

export default LandingPage;
