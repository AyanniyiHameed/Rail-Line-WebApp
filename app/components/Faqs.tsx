'use client'
import React from 'react'
import Image from 'next/image'

type Props = {}

const Faqs = (props: Props) => {
   const [openIndex, setOpenIndex] = React.useState<number | null>(null);
 
const faqs = [
  {
    question: "How do I book a train ticket on RailLine?",
    answer:
      "Search your route, compare the journeys and pick one. Booking is a demo for now: journeys and fares are sample data, no money is taken and the ticket isn't valid for travel.",
  },
  {
    question: "Can I get refunds or change my ticket?",
    answer:
      "Not yet, because nothing is really being sold. When booking goes live, we want the change and refund rules shown clearly before you pay.",
  },
  {
    question: "Are there any hidden fees?",
    answer:
      "Nothing is charged today. Our aim is no surprises: you'll see the full price before you pay.",
  },
  {
    question: "Do I need to print my ticket?",
    answer:
      "Our aim is digital tickets you can show on your phone. Real tickets aren't available yet, so please buy yours from a train company or station.",
  },
];

    return (
        <>
          <div id="faqs" className="relative max-w-4xl mx-auto flex flex-col md:flex-row items-start justify-center mt-8 mb-24 sm:mt-16 sm:mb-32 gap-10 px-4 md:px-0 scroll-mt-8">
              <Image
                  className="max-w-sm object-cover rounded-xl"
                  src="/images/faqpic.jpg"
                  alt="Faq Illustration"
                  width={350}
                  height={400}
                  

              />
              <div>
                  <p className="text-red-600 mb-2 text-[20px] font-medium">FAQs</p>
                <h1 className="text-3xl font-semibold tracking-tight">
                    Got questions? We’ve got answers
                </h1>
                <p className="text-sm text-slate-500 mt-2 pb-4">
                Everything you need to know about booking, tickets, and travelling with RailLine.          
                </p>
                  {faqs.map((faq, index) => (
                      <div className="border-b border-slate-200 py-4 cursor-pointer" key={index} onClick={() => setOpenIndex(openIndex === index ? null : index)}>
                          <div className="flex items-center justify-between">
                              <h3 className="text-base font-medium">
                                  {faq.question}
                              </h3>
                              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" className={`${openIndex === index ? "rotate-180" : ""} transition-all duration-500 ease-in-out`}>
                                  <path d="m4.5 7.2 3.793 3.793a1 1 0 0 0 1.414 0L13.5 7.2" stroke="#1D293D" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                          </div>
                          <p className={`text-sm text-slate-500 transition-all duration-500 ease-in-out max-w-md ${openIndex === index ? "opacity-100 max-h-75 translate-y-0 pt-4" : "opacity-0 max-h-0 -translate-y-2"}`} >
                              {faq.answer}
                          </p>
                      </div>
                  ))}
              </div>
          </div>
      </>
    );
};


export default Faqs