import React from 'react'
import Link from 'next/link'
import { Button } from "@/components/ui/button"

type Props = {}

const travelItems = [
  {
    title: "Service Updates",
    description:
      "Keep track of what’s happening across the network in real time. Check live departures and arrivals, spot delays early, and find alternative routes if your journey is disrupted.",
    buttonText: "Check service updates →",
    href: "/live-times",
  },
  {
    title: "Engineering Works",
    description:
      "Planned work can close part of a line. Check which London Tube, Elizabeth line, Overground, DLR and tram services are closed or part-closed right now, before you set off.",
    buttonText: "View line status →",
    href: "/live-times?view=status",
  },
  {
    title: "London Station Map",
    description:
      "Not sure which London terminal you need? See where the main stations are and where their trains go, with a link to each one’s live times.",
    buttonText: "View station map →",
    href: "/route-map",
  },
];

const TravelHub = (props: Props) => {
  return (
    <section className="relative z-10 mx-auto max-w-7xl px-4 sm:px-10">
        <div className='bg-gray-800 px-5 py-8 sm:px-8 sm:py-10 rounded-lg mb-10'>
            <h2 className='mb-4 text-gray-50 font-bold text-3xl tracking-tight'>Travel Hub</h2>
            <p className='text-[13px] mb-5 text-white'>Stay ahead of your journey with real-time travel insights. 
            From delays to route changes, We keep you informed so you can move through 
            the network without surprises.</p>

            <div className='grid gap-6 md:grid-cols-3 lg:gap-10'>
                {travelItems.map((item, index) => (
                    <div key = {index} className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-red-600 p-6 sm:p-8 backdrop-blur-lg transition hover:bg-white/10">
                        <h3 className='font-semibold text-white mb-3 text-center'>{item.title}</h3>
                        <hr />
                        <p className="mt-3 text-white text-sm leading-relaxed text-center">{item.description}</p> 
                        <div className='mt-auto flex justify-center'>
                            {item.href ? (
                                <Button asChild className='bg-white mt-4 font-bold w-full max-w-2xs h-12 text-red-600' variant="outline">
                                    <Link href={item.href}>{item.buttonText}</Link>
                                </Button>
                            ) : (
                                <Button disabled className='bg-white mt-4 font-bold w-full max-w-2xs h-12 text-red-600' variant="outline">
                                    Coming soon
                                </Button>
                            )}
                        </div>

                    </div>
                    )    
                )}
            </div>
        </div>
    </section>  

  )
}

export default TravelHub