export interface EvalScenario {
  id: string;
  category: "marketing" | "dashboard" | "ai_streaming" | "ecommerce" | "auth" | "docs";
  url: string;
  prompt: string;
  expectedSuccessCriteria: string[];
}

/**
 * Deterministic smoke tests using stable, simple public sites.
 * These should be reliable enough to run in CI without flaking.
 */
export const SMOKE_SCENARIOS: EvalScenario[] = [
  {
    id: "smoke-hn",
    category: "dashboard",
    url: "https://news.ycombinator.com",
    prompt: "Browse the top stories, navigate to the Show HN list, and highlight the top post",
    expectedSuccessCriteria: ["Show HN list loaded successfully"],
  },
  {
    id: "smoke-react-docs",
    category: "docs",
    url: "https://react.dev",
    prompt: "Navigate to the installation docs and find how to start a new React project",
    expectedSuccessCriteria: ["Installation guides or frameworks list are visible"],
  },
];

/**
 * Real-world scenarios (35+ flows) across various categories.
 * Best-effort testing that may fail due to A/B tests or bot protection.
 */
export const REALWORLD_SCENARIOS: EvalScenario[] = [
  // Marketing & Landing Pages
  { id: "mkt-stripe", category: "marketing", url: "https://stripe.com", prompt: "Show the global payments infrastructure and locate the developers section", expectedSuccessCriteria: ["Developers link or section is visible"] },
  { id: "mkt-vercel", category: "marketing", url: "https://vercel.com", prompt: "Explore the Vercel homepage, find the pricing link, and show the Pro tier", expectedSuccessCriteria: ["Pro tier pricing is visible"] },
  { id: "mkt-linear", category: "marketing", url: "https://linear.app", prompt: "Showcase the Linear homepage and open the features overview", expectedSuccessCriteria: ["Features page or section is visible"] },
  { id: "mkt-figma", category: "marketing", url: "https://www.figma.com", prompt: "Explore the Figma landing page and find the enterprise plan details", expectedSuccessCriteria: ["Enterprise plan information is visible"] },
  { id: "mkt-notion", category: "marketing", url: "https://www.notion.so", prompt: "Scroll through the Notion homepage and find the template gallery", expectedSuccessCriteria: ["Template gallery link or section is visible"] },
  
  // Docs & Help Centers
  { id: "docs-nextjs", category: "docs", url: "https://nextjs.org/docs", prompt: "Search the Next.js docs for 'App Router' and show the overview page", expectedSuccessCriteria: ["App Router documentation is visible"] },
  { id: "docs-tailwind", category: "docs", url: "https://tailwindcss.com", prompt: "Search the Tailwind docs for 'Flexbox' and show the flex-direction utility", expectedSuccessCriteria: ["Flex direction documentation is visible"] },
  { id: "docs-playwright", category: "docs", url: "https://playwright.dev", prompt: "Navigate to the API reference and find the Page.screenshot method", expectedSuccessCriteria: ["Page.screenshot API documentation is visible"] },
  { id: "docs-github", category: "docs", url: "https://docs.github.com", prompt: "Search for GitHub Actions and open the quickstart guide", expectedSuccessCriteria: ["GitHub Actions quickstart guide is visible"] },
  { id: "docs-stripe", category: "docs", url: "https://docs.stripe.com", prompt: "Find the documentation for Stripe Checkout integration", expectedSuccessCriteria: ["Stripe Checkout integration guide is visible"] },

  // AI Chat & Generation
  { id: "ai-hf-chat", category: "ai_streaming", url: "https://huggingface.co/chat", prompt: "Show the active models or the trending spaces list", expectedSuccessCriteria: ["List of spaces or models is visible"] },
  { id: "ai-poe", category: "ai_streaming", url: "https://poe.com", prompt: "Explore the Poe homepage and find the list of available bots", expectedSuccessCriteria: ["List of available bots is visible"] },
  { id: "ai-perplexity", category: "ai_streaming", url: "https://www.perplexity.ai", prompt: "Search for 'quantum computing' and show the generated answer", expectedSuccessCriteria: ["Generated answer about quantum computing is visible"] },
  { id: "ai-phind", category: "ai_streaming", url: "https://www.phind.com", prompt: "Ask Phind how to reverse a string in Python and wait for the response", expectedSuccessCriteria: ["Python code to reverse a string is visible"] },
  { id: "ai-v0", category: "ai_streaming", url: "https://v0.dev", prompt: "Explore the v0 homepage and browse the featured generations", expectedSuccessCriteria: ["Featured UI generations are visible"] },

  // Ecommerce & Browsing
  { id: "eco-airbnb", category: "ecommerce", url: "https://www.airbnb.com", prompt: "Browse available cabins or beach houses in a popular destination", expectedSuccessCriteria: ["Property listings are shown on page"] },
  { id: "eco-amazon", category: "ecommerce", url: "https://www.amazon.com", prompt: "Search for 'mechanical keyboard' and sort the results by average customer review", expectedSuccessCriteria: ["Mechanical keyboard search results are visible"] },
  { id: "eco-etsy", category: "ecommerce", url: "https://www.etsy.com", prompt: "Search for handmade pottery and open the first listing", expectedSuccessCriteria: ["Handmade pottery listing details are visible"] },
  { id: "eco-zillow", category: "ecommerce", url: "https://www.zillow.com", prompt: "Search for homes in Austin, TX and show the map view", expectedSuccessCriteria: ["Real estate map view for Austin is visible"] },
  { id: "eco-wayfair", category: "ecommerce", url: "https://www.wayfair.com", prompt: "Browse living room furniture and filter for sofas", expectedSuccessCriteria: ["Sofa product listings are visible"] },

  // Dashboards & Complex UIs (Unauthenticated mockups or public dashboards)
  { id: "dash-github-trending", category: "dashboard", url: "https://github.com/trending", prompt: "Browse the trending repositories and filter by TypeScript", expectedSuccessCriteria: ["Trending TypeScript repositories are visible"] },
  { id: "dash-npm", category: "dashboard", url: "https://www.npmjs.com", prompt: "Search for 'react' and view the package statistics", expectedSuccessCriteria: ["React package statistics are visible"] },
  { id: "dash-ycombinator", category: "dashboard", url: "https://www.ycombinator.com/companies", prompt: "Browse YC companies and filter by industry (e.g. AI or B2B)", expectedSuccessCriteria: ["Filtered list of YC companies is visible"] },
  { id: "dash-producthunt", category: "dashboard", url: "https://www.producthunt.com", prompt: "Browse today's top products and open the top hunted product", expectedSuccessCriteria: ["Product details page for a top product is visible"] },
  { id: "dash-kaggle", category: "dashboard", url: "https://www.kaggle.com/datasets", prompt: "Search for 'climate data' datasets and sort by most votes", expectedSuccessCriteria: ["Climate datasets sorted by votes are visible"] },
  { id: "dash-dribbble", category: "dashboard", url: "https://dribbble.com", prompt: "Search for 'dashboard ui' and open a popular shot", expectedSuccessCriteria: ["Dashboard UI shot details are visible"] },
  { id: "dash-behance", category: "dashboard", url: "https://www.behance.net", prompt: "Search for 'web design' projects and filter by most appreciated", expectedSuccessCriteria: ["Web design projects are visible"] },
  { id: "dash-coinmarketcap", category: "dashboard", url: "https://coinmarketcap.com", prompt: "View the top 10 cryptocurrencies and click on Ethereum", expectedSuccessCriteria: ["Ethereum price and chart are visible"] },
  { id: "dash-tv", category: "dashboard", url: "https://www.tradingview.com", prompt: "Open the markets overview and view the S&P 500 chart", expectedSuccessCriteria: ["S&P 500 chart is visible"] },
  { id: "dash-weather", category: "dashboard", url: "https://weather.com", prompt: "Search for the weather forecast in New York City", expectedSuccessCriteria: ["New York City weather forecast is visible"] },

  // Auth, Iframe, Nested Scroll (Public analogues)
  { id: "auth-github-login", category: "auth", url: "https://github.com/login", prompt: "Navigate to the login page and attempt to sign in with an invalid username", expectedSuccessCriteria: ["Invalid username or password error is visible"] },
  { id: "iframe-youtube", category: "marketing", url: "https://www.youtube.com", prompt: "Search for a DemoFlow tutorial and play the video", expectedSuccessCriteria: ["Video player is visible"] },
  { id: "nested-mdn", category: "docs", url: "https://developer.mozilla.org", prompt: "Search for 'Array.map', scroll down the nested sidebar to find 'Array.reduce', and open it", expectedSuccessCriteria: ["Array.reduce documentation is visible"] },
  { id: "nested-reddit", category: "dashboard", url: "https://www.reddit.com/r/programming", prompt: "Scroll through the programming subreddit and open a post with many comments", expectedSuccessCriteria: ["Reddit post comments are visible"] },
  { id: "auth-hackernews", category: "auth", url: "https://news.ycombinator.com/login", prompt: "Attempt to create a new account with a random username", expectedSuccessCriteria: ["Account creation form or error is visible"] }
];

/**
 * Default eval suite uses smoke scenarios only.
 * Use REALWORLD_SCENARIOS for manual best-effort testing.
 */
export const EVAL_SCENARIOS = SMOKE_SCENARIOS;
