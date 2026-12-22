import { Search, Ticket, TrainFront } from "lucide-react";

const steps = [
  {
    icon: Search,
    title: "Search",
    text: "Tell us where you're starting, where you're going and when. We look across the network for you.",
  },
  {
    icon: Ticket,
    title: "Book",
    text: "Pick the journey that suits you and check out in a few taps. Your tickets wait in My tickets.",
  },
  {
    icon: TrainFront,
    title: "Travel",
    text: "Check live times and line status before you leave, so there are no surprises at the station.",
  },
];

const HowItWorks = () => {
  return (
    <section className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-10 sm:py-24">
      <div className="mb-12 text-center sm:mb-16">
        <p className="text-sm font-semibold uppercase tracking-widest text-red-600">Simple by design</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">
          How it works
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-base text-gray-600">
          Three steps from &ldquo;where to?&rdquo; to your seat.
        </p>
      </div>

      <ol className="grid gap-10 md:grid-cols-3 md:gap-8">
        {steps.map((step, index) => (
          <li key={step.title} className="relative flex flex-col items-center text-center">
            {/* A line joining the steps together (desktop only, not after the last one) */}
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className="absolute left-1/2 top-8 hidden h-px w-full border-t-2 border-dashed border-gray-200 md:block"
              />
            )}

            <span className="relative flex size-16 items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-red-600/20 ring-8 ring-white">
              <step.icon aria-hidden="true" className="size-7" />
            </span>
            <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-gray-400">
              Step {index + 1}
            </p>
            <h3 className="mt-1 text-xl font-semibold text-gray-900">{step.title}</h3>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-gray-600">{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default HowItWorks;
