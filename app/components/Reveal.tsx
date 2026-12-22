'use client'

import { useEffect, useRef, type ReactNode } from "react";

// Fades its contents up the first time they're scrolled into view.
//
// The contents start VISIBLE and are only hidden once this code is running, so the
// page still shows everything if JavaScript is slow or fails to load.
const Reveal = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    // Respect the device's "reduce motion" setting
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Already on screen: hiding it now would make it blink
    if (element.getBoundingClientRect().top < window.innerHeight) return;

    element.dataset.reveal = "hidden";

    // The browser tells us when the element comes into view, so we never
    // have to listen to every scroll movement ourselves
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.dataset.reveal = "shown";
        observer.disconnect(); // once is enough
      },
      { rootMargin: "0px 0px -10% 0px" }, // wait until it's a little way up the screen
    );
    observer.observe(element);

    return () => {
      observer.disconnect();
      delete element.dataset.reveal;
    };
  }, []);

  return <div ref={ref}>{children}</div>;
};

export default Reveal;
