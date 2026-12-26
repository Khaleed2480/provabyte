import type { Ctx } from "../context.ts";

type Sample = [key: string, category: string, title: string, budget: number, days: number, description: string];

// Examples, posted under one account that says so. They are never shown as real demand.
export const SAMPLES: Sample[] = [
  ["landing-page", "Development", "Build a landing page for a coffee subscription", 450, 10, "One responsive page from a finished Figma file: hero, plans, questions and a sign up form.\n\nIt should load fast on a phone and score above 90 in Lighthouse. We provide the copy and photos."],
  ["booking-app", "Development", "Mobile booking app for a chain of barber shops", 2800, 45, "An iOS and Android app where people pick a branch, a barber and a time, and get a reminder the day before.\n\nWe have the designs. You build the app and a small admin page, and hand over the code with a guide to release it."],
  ["soroban-review", "Development", "Review a small Soroban contract", 900, 7, "About 400 lines of Rust that hold deposits for a savings group. We want a written review with each problem, how serious it is and how to fix it.\n\nThis is a review by an experienced developer, not a formal audit."],
  ["bakery-logo", "Design", "Logo and packaging label for a family bakery", 180, 7, "A simple mark that works on a paper bag, a sticker and a shop sign, plus one label layout for bread.\n\nDeliver SVG and print ready PDF files. Two rounds of changes."],
  ["clinic-screens", "Design", "Redesign the patient sign in screens for a clinic", 750, 14, "Six screens that older patients find hard to use. We need larger text, clearer steps and fewer fields.\n\nDeliver a Figma file with components, and a short note on the choices you made."],
  ["app-explainer", "Motion", "45 second animated explainer for a budgeting app", 600, 12, "Flat 2D animation from our script. You make the storyboard, then the animation, then sound effects.\n\nDeliver one wide and one tall version for phones."],
  ["logo-sting", "Motion", "Short logo animation for a video channel", 90, 4, "Three to five seconds, clean, no particles. We supply the logo as SVG.\n\nDeliver a transparent video file and the project file."],
  ["travel-articles", "Writing", "Four articles on slow travel by train", 320, 14, "Each about 1,200 words, with your own route suggestions and checked facts. Friendly voice, no filler.\n\nPlease include one link to something you have published."],
  ["help-center", "Writing", "Rewrite 25 help pages in plain English", 550, 15, "Our help pages are correct but hard to read. Each is around 200 words. Rewrite them so someone in a hurry finds the answer in the first two lines."],
  ["store-email", "Marketing", "Welcome email series for an online plant shop", 240, 8, "Five emails sent over two weeks after someone joins the list. You write the copy, subject lines and a simple plan for when each one goes out."],
  ["app-launch", "Marketing", "Launch plan for a language learning app", 1200, 20, "We launch in three countries in spring with a small budget. We want a week by week plan, the channels you would pick and why, and how to measure each one."],
  ["survey-analysis", "AI & Data", "Clean and chart a survey of 6,000 answers", 380, 6, "One spreadsheet with messy text answers. Clean it, group the answers, and make eight charts we can put in a report.\n\nDeliver the cleaned file and the script you used."],
  ["support-bot", "AI & Data", "Question answering assistant over our product manuals", 2400, 30, "About 300 PDF pages in English and Spanish. The assistant must quote the page it used, and say so when it does not know.\n\nIncludes a test set of 100 questions with results."],
  ["podcast-edit", "Audio", "Edit and mix six podcast episodes", 420, 14, "Two speakers, about 40 minutes each, recorded in separate tracks. Remove long pauses, balance the voices and add our intro.\n\nOne episode first, then the other five."],
  ["spanish-voice", "Audio", "Spanish voice over for a museum audio guide", 260, 9, "Twelve short stops, about 14 minutes in total. Neutral Latin American Spanish, calm and warm. We provide the script.\n\nDeliver one clean file per stop."],
  ["site-french", "Translation", "Translate a hotel website from English to French", 300, 10, "Around 5,000 words: rooms, dining, policies and an events page. You should be a native French speaker.\n\nWe need natural text for guests, not a word for word copy."],
  ["app-japanese", "Translation", "Japanese translation for a fitness app", 520, 12, "1,100 short strings with screenshots for context, plus the store description. Buttons must fit the space, so some will need a shorter wording."],
  ["order-support", "Support", "Weekend customer support for a small clothing store", 480, 28, "Answer emails and store messages on Saturdays and Sundays for four weeks, about four hours a day. We give you written answers for common questions and the rules for refunds."],
  ["bookkeeping", "Business", "Sort three months of receipts for a design studio", 210, 7, "About 180 receipts and invoices as photos and PDFs. Put them into our spreadsheet with date, supplier, category and tax, and list anything that is missing."],
  ["pitch-model", "Business", "Five year financial model for a solar startup", 1600, 18, "Revenue, costs, hiring and cash, with three cases we can switch between. It must be a normal spreadsheet with clear inputs, so we can explain every number ourselves."],
];

/** Adds the examples once, or takes them away when SAMPLE_JOBS is off. */
export async function ensureSampleJobs(ctx: Ctx) {
  if (ctx.config.SAMPLE_JOBS === "off") return void (await ctx.db.query("DELETE FROM jobs WHERE sample_key IS NOT NULL"));
  await ctx.db.tx(async (q) => {
    const [known] = await q.query("SELECT client_id FROM jobs WHERE sample_key IS NOT NULL LIMIT 1");
    // No email, password or passkey, so nobody can ever sign in to it.
    const [owner] = known
      ? [{ id: known.client_id }]
      : await q.query("INSERT INTO users (display_name, role, auth_provider) VALUES ('Provabyte examples', 'client', 'email') RETURNING id");
    for (const [key, category, title, budget, days, description] of SAMPLES) {
      await q.query(
        `INSERT INTO jobs (client_id, title, category, description, budget_usdc, delivery_days, sample_key, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'infinity') ON CONFLICT (sample_key) DO NOTHING`,
        [owner!.id, title, category, description, budget, days, key],
      );
    }
  });
}
