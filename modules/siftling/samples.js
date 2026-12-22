// Made-up sample UIs.
export const samples = {
  cards: ["Cards", () => {
    const L = { Rust: "#ff8f6b", Go: "#5fd3f3", TypeScript: "#7fb0ff", Python: "#ffe08a" };
    const P = [["mossdb","A tiny database that lives in one file","Rust",18400,"12 Nov 2026"],["quietlog","Logs that only speak up when it matters","Go",3120,"3 Dec 2026"],["pagelift","Turn any web page into clean Markdown","TypeScript",9870,"18 Aug 2026"],["nightowl","Run your cron jobs from a sleeping laptop","Python",1240,"27 Oct 2026"],["forkcast","Predict merge conflicts before they land","Rust",6550,"9 Sep 2026"],["tinfoil","Strip secrets out of anything you paste","TypeScript",12300,"1 Dec 2026"],["pebble-cache","A cache you can read with your own eyes","Go",7410,"22 Jul 2026"],["dockhand","Tidy up containers you forgot about","Go",2980,"14 Oct 2026"],["snapcase","Screenshot tests that explain the change","TypeScript",15600,"6 Dec 2026"],["lazytype","Python type hints, written while you wait","Python",8820,"30 Sep 2026"],["portside","See what is using port 3000","Rust",21900,"25 Nov 2026"],["cachemire","A soft, warm cache for slow APIs","Python",4460,"2 Aug 2026"],["graphite-ui","Charts drawn like pencil sketches","TypeScript",5130,"19 Nov 2026"],["relaypad","Share a terminal with a link","Go",10750,"11 Jul 2026"],["inkwell","A Markdown editor with no buttons","Rust",3890,"8 Dec 2026"],["modelbench","Time local models on your own machine","Python",13200,"15 Dec 2026"],["undo-git","One command to undo the last mistake","Rust",27300,"4 Nov 2026"],["mailroom","Test emails without sending any","Go",1980,"21 Sep 2026"],["kindling","Start a new project in ten seconds","TypeScript",6040,"16 Oct 2026"],["sparrow","A small queue for small jobs","Python",2270,"29 Aug 2026"],["edgecase","Find the inputs that break your function","TypeScript",11400,"10 Dec 2026"],["warmcache","Fill the cache before users arrive","Go",1530,"5 Oct 2026"],["lintel","A linter that fixes instead of nagging","Rust",9210,"13 Dec 2026"],["papertrail-ai","Show where every AI answer came from","Python",16800,"18 Dec 2026"]];
    return `<style>
  body { margin: 0; padding: 16px 18px; background: #0f2b33; color: #e8f4f2; font-family: "Trebuchet MS", "Segoe UI", sans-serif; }
  h1 { margin: 0 0 12px; font-size: 24px; }
  .projects { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
  .project { display: flex; flex-direction: column; padding: 14px; background: #17404b; border-radius: 14px; }
  .project h3 { margin: 0 0 4px; font-size: 18px; }
  .project .desc { flex: 1; margin: 0 0 8px; font-size: 14px; line-height: 1.35; color: #b4d3d1; }
  .meta, .foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 10px; font-size: 14px; }
  .meta b { color: #ffd166; }
  .foot { margin-top: 8px; }
  .project time { font-size: 13px; color: #8fb5b4; }
  .project button { padding: 6px 14px; border: 0; border-radius: 9px; background: #ffd166; color: #16262b; font: inherit; font-weight: bold; }
  @media (max-width: 560px) { body { padding: 14px; } .projects { grid-template-columns: repeat(2, 1fr); gap: 10px; } .project { padding: 11px; } }
</style>
<h1>Open source projects</h1>
<div class="projects">
${P.map(([n,d,l,s,u]) => `  <article class="project">
    <h3>${n}</h3>
    <p class="desc">${d}</p>
    <div class="meta"><span class="language" style="color: ${L[l]}">${l}</span> <b class="stars">★ ${s < 1e4 ? s.toLocaleString("en-US") : (s / 1e3).toFixed(1) + "k"}</b></div>
    <div class="foot"><time>${u}</time> <button>View</button></div>
  </article>`).join("\n")}
</div>`; }],
  table: ["Table", () => {
    const O = [["#1042","Asha Rao","Paid","₹12,400","04/12/2026"],["#1043","Dev Malik","Pending","₹980","07/12/2026"],["#1044","Lina Costa","Paid","₹1,05,000","28/11/2026"],["#1045","Omar Haddad","Refunded","₹2,150","15/10/2026"],["#1046","Mei Tanaka","Paid","₹45,900","19/12/2026"],["#1047","Ravi Iyer","Overdue","₹7,300","02/09/2026"],["#1048","Sara Lind","Paid","₹610","11/12/2026"],["#1049","Noah Brandt","Pending","₹18,250","16/12/2026"],["#1050","Isha Menon","Paid","₹3,499","21/11/2026"],["#1051","Tomás Vidal","Overdue","₹26,000","30/08/2026"],["#1052","Priti Shah","Paid","₹8,820","09/12/2026"],["#1053","Ben Okoro","Refunded","₹14,075","05/11/2026"]];
    return `<style>
  .orders { width: 100%; border-collapse: collapse; font: 15px/1.4 system-ui, sans-serif; color: #1d2433; }
  .orders th { text-align: left; padding: 10px 12px; background: #1d2433; color: #fff; white-space: nowrap; }
  .orders td { padding: 10px 12px; border-bottom: 1px solid #dfe3ea; white-space: nowrap; }
  .orders tbody tr:nth-child(even) { background: #f5f7fa; }
  .status { padding: 3px 9px; border-radius: 20px; font-size: 13px; background: #dfe3ea; }
  .paid { background: #cdeed8; } .overdue { background: #ffd4cf; }
</style>
<div style="overflow-x: auto">
<table class="orders">
  <thead><tr><th>Order</th><th>Customer</th><th>Status</th><th>Amount</th><th>Due</th></tr></thead>
  <tbody>
${O.map(([o,c,s,a,d]) => `    <tr><td>${o}</td><td>${c}</td><td><span class="status ${s.toLowerCase()}">${s}</span></td><td>${a}</td><td>${d}</td></tr>`).join("\n")}
  </tbody>
</table>
</div>`; }],
  react: ["React", () => `import { Clock } from "lucide-react";

const episodes = [
  { title: "Why your cache is lying to you", show: "Stack Trace", mins: 42, plays: "18.2k", when: "2 days ago" },
  { title: "Postgres at 3 a.m.", show: "On Call", mins: 57, plays: "9.4k", when: "5 hours ago" },
  { title: "Small models, big laptops", show: "Local First", mins: 31, plays: "1.1M", when: "3 weeks ago" },
  { title: "The regex that took down Friday", show: "On Call", mins: 38, plays: "64k", when: "1 month ago" },
  { title: "Agents need passports", show: "Stack Trace", mins: 49, plays: "27k", when: "6 days ago" },
  { title: "CSS grew up while you were out", show: "Front Matter", mins: 28, plays: "33.5k", when: "2 weeks ago" },
  { title: "Shipping a game in one file", show: "Front Matter", mins: 45, plays: "12k", when: "yesterday" },
  { title: "Offline is a feature", show: "Local First", mins: 36, plays: "7.8k", when: "4 days ago" },
];

export default function Episodes() {
  return (
    <main className="min-h-screen bg-slate-900 p-6 text-slate-100">
      <h1 className="mb-4 text-2xl font-bold">Latest episodes</h1>
      <ul className="divide-y divide-slate-700">
        {episodes.map((e) => (
          <li key={e.title} className="flex items-center justify-between gap-4 py-3">
            <div>
              <h2 className="font-semibold">{e.title}</h2>
              <p className="text-sm text-slate-400">{e.show}</p>
            </div>
            <div className="shrink-0 text-right text-sm text-slate-300">
              <p><Clock className="inline" /> {e.mins} min</p>
              <p>{e.plays} plays</p>
              <p className="text-teal-300">{e.when}</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}`],
};
