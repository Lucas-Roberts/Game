const sections = [
  ["WORLD", "Lorem ipsum dolor sit amet"],
  ["CULTURE", "Consectetur adipiscing elit"],
  ["BUSINESS", "Sed do eiusmod tempor"],
  ["SCIENCE", "Ut enim ad minim veniam"],
  ["SPORT", "Quis nostrud exercitation"],
  ["OPINION", "Duis aute irure dolor"],
];

export default function Newspaper() {
  return (
    <article className="flex aspect-[0.72/1] w-[min(90vw,120vh)] flex-col overflow-hidden border border-[#25231e] bg-[#f4f0e5] px-[4%] pb-[4%] pt-[2.5%] text-[#211f1a] shadow-[8px_10px_0_rgba(25,20,15,0.35)]">
      <header className="mb-[3%] text-center">
        <div className="flex justify-between border-y border-[#25231e] py-1 text-[clamp(5px,0.65vw,8px)] font-bold uppercase tracking-[0.16em]">
          <span>Daily Edition</span>
          <span>Vol. 001</span>
          <span>Catch24</span>
        </div>

        <h1 className="py-[2%] font-serif text-[clamp(26px,5.5vw,54px)] font-black leading-none tracking-[-0.06em]">
          THE DAILY BRIEF
        </h1>

        <div className="border-y-4 border-double border-[#25231e] py-1 text-[clamp(5px,0.7vw,9px)] font-bold uppercase tracking-[0.2em]">
          The last 24 hours, in print
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-2 border-l border-t border-[#454137]">
        {sections.map(([category, headline], index) => (
          <section
            key={index}
            className="overflow-hidden border-b border-r border-[#454137] p-[7%]"
          >
            <p className="mb-[5%] border-b border-[#8f897c] pb-1 text-[clamp(5px,0.65vw,8px)] font-bold uppercase tracking-[0.16em]">
              {category}
            </p>

            <h2 className="mb-[5%] font-serif text-[clamp(9px,1.25vw,15px)] font-bold leading-[1.05]">
              {headline}
            </h2>

            <p className="text-justify font-serif text-[clamp(6px,0.78vw,9px)] leading-[1.3] first-letter:float-left first-letter:mr-1 first-letter:text-[2.5em] first-letter:font-bold first-letter:leading-[0.8]">
              Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do
              eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut
              enim ad minim veniam, quis nostrud exercitation.
            </p>
          </section>
        ))}
      </div>
    </article>
  );
}
