import { WalletIcon } from "lucide-react";
import Image from "next/image";
import Values from "./components/Values";
import TravelHub from "./components/TravelHub";
import PopularRoutes from "./components/PopularRoutes";
import CallToAction from "./components/CallToAction";
import Faqs from "./components/Faqs";
import Searchbox from "./components/Searchbox";
import FindTrainModal from "./components/FindTrainModal";
import HowItWorks from "./components/HowItWorks";
import NetworkStatus from "./components/NetworkStatus";
import LondonStations from "./components/LondonStations";
import HeroHeading from "./components/HeroHeading";
import Reveal from "./components/Reveal";

export default function Home() {
  return (
    <>
      <section className="relative h-screen w-full overflow-hidden">
        {/* Background Image */}
        <Image
          src="/images/heroPic.jpg"
          alt="Trains on the platform"
          fill
          priority
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-b from-black/70 via-black/40 to-black/70" />

        <div className="relative z-10 flex h-full flex-col items-center justify-center -mt-7 px-6 text-center text-white">
          <HeroHeading text="Travel Smarter Across the UK" />

          <p className="intro-subtitle mt-4 max-w-xl text-lg text-gray-200">
            Real-time journeys. Simple booking. No chaos.
          </p>

          <div className="intro-button">
            <FindTrainModal />
          </div>
        </div>
        
      </section>
      <Searchbox/>  

      {/* Each section below the first screen fades up as you reach it */}
      <Reveal><Values /></Reveal>
      <Reveal><HowItWorks /></Reveal>
      <Reveal><TravelHub /></Reveal>
      <Reveal><NetworkStatus /></Reveal>
      <Reveal><PopularRoutes/></Reveal>
      <Reveal><LondonStations /></Reveal>
      <Reveal><Faqs/></Reveal>
      <Reveal><CallToAction/></Reveal>
      
    
    
    </>
  );
}
