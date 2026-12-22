import { TFL_LINES } from "@/lib/lines";

// The home page headline: the letters flip in like a station departure board, then
// four line-coloured stripes sweep across underneath. The animations themselves are
// CSS (see app/globals.css), so this needs no JavaScript in the browser.

const STRIPES = ["bakerloo", "central", "mildmay", "suffragette"];
const FIRST_LETTER_MS = 150;
const BETWEEN_LETTERS_MS = 35;

const HeroHeading = ({ text }: { text: string }) => {
  const words = text.split(" ");

  return (
    <>
      <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">
        {/* Screen readers get the sentence once, not one letter at a time */}
        <span className="sr-only">{text}</span>

        <span aria-hidden="true">
          {words.map((word, wordIndex) => {
            // How many letters came before this word, so the flips carry on in order
            const before = words.slice(0, wordIndex).join("").length;

            return (
              <span key={wordIndex}>
                {/* Keeping each word together stops it breaking in half on a phone */}
                <span className="intro-word inline-block whitespace-nowrap">
                  {[...word].map((letter, letterIndex) => (
                    <span
                      key={letterIndex}
                      className="intro-letter inline-block"
                      style={{
                        animationDelay: `${FIRST_LETTER_MS + (before + letterIndex) * BETWEEN_LETTERS_MS}ms`,
                      }}
                    >
                      {letter}
                    </span>
                  ))}
                </span>{" "}
              </span>
            );
          })}
        </span>
      </h1>

      <div aria-hidden="true" className="mt-4 flex w-56 flex-col gap-1 md:w-72">
        {STRIPES.map((id, index) => (
          <span
            key={id}
            className="intro-stripe h-1 rounded-full"
            style={{ backgroundColor: TFL_LINES[id].color, animationDelay: `${900 + index * 90}ms` }}
          />
        ))}
      </div>
    </>
  );
};

export default HeroHeading;
