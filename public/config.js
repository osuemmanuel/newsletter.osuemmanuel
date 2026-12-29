/* ==========================================================================
   Editable Newsletter Content & Configuration
   Edit author name, biography, draft insights, sample issue, and FAQ here.
   Leave optional fields (contactEmail, launchNote, cadence) empty ("") to
   omit them cleanly without showing unconfirmed claims or dead links.
   ========================================================================== */

window.NEWSLETTER_CONFIG = {
  author: {
    // Single source of truth for the newsletter title and wordmark
    name: 'Emmanuel.O',

    // Optional contact email. When empty, the footer omits the Contact link.
    contactEmail: '',
    contactWhatsApp: '+2349074110208',

    // Optional unconfirmed details — leave empty until finalized.
    launchNote: '',
    cadence: '',

    // Editable author introduction (no invented credentials or claims)
    introHeading: 'About the writer',
    introParagraphs: [
      "I'm Emmanuel.O. This is a place to collect things I'm thinking about.",
      "I don't have everything figured out. These are notes from paying attention, asking better questions, and seeing what holds up in everyday life."
    ]
  },

  hero: {
    eyebrow: "Notes from Emmanuel.O",
    headline: "Thoughts Unfiltered.",
    copy: "Money, people, faith, work, academics, art, design, technology, and everything in between. Newsletter by Emmanuel Osu.",
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    buttonLabel: 'Join waitlist',
    privacyNote: "Free to join. Unsubscribe anytime.",
  },

  // Eight core themes from the PRD. Draft insights are clearly labeled as previews.
  topics: [
    {
      id: 'finance',
      label: 'Finance',
      overlaps: ['Human behavior', 'Personal development'],
      badge: 'Preview draft',
      title: 'Calm money decisions start before the spreadsheet.',
      excerpt: 'Most financial friction isn’t a math problem. It’s a clarity problem — knowing what "enough" looks like before someone else defines it for you, and leaving room between earning and reacting.',
      prompt: 'A quiet question worth asking: what purchase this month was solving a feeling rather than a need?'
    },
    {
      id: 'human-behavior',
      label: 'Human behavior',
      overlaps: ['Psychology', 'Design'],
      badge: 'Preview draft',
      title: 'Defaults shape more of our week than willpower does.',
      excerpt: 'We like to believe we choose deliberately from scratch each morning. In reality, whatever is easiest to reach — the app on our home screen, the snack on the counter, the routine we inherited — casts the first vote.',
      prompt: 'Small shifts in friction often outperform big promises to try harder.'
    },
    {
      id: 'psychology',
      label: 'Psychology',
      overlaps: ['Personal development', 'Faith'],
      badge: 'Preview draft',
      title: 'Naming a feeling shrinks its hold on you.',
      excerpt: 'When stress stays vague, it borrows energy from everything else you care about. Writing down what you are actually worried about turns an endless fog into a sentence you can examine.',
      prompt: 'Clarity rarely solves the whole problem, but it usually shows you the next honest step.'
    },
    {
      id: 'design',
      label: 'Design',
      overlaps: ['Technology', 'Psychology'],
      badge: 'Preview draft',
      title: 'Good design removes noise until the useful part feels obvious.',
      excerpt: 'Whether it’s a room, a sentence or a screen, restraint is an act of respect for the person on the other side. Every extra line asks for a sliver of attention it has to earn.',
      prompt: 'Before adding one more feature, ask what can quietly step out of the way.'
    },
    {
      id: 'technology',
      label: 'Technology',
      overlaps: ['Design', 'Human behavior'],
      badge: 'Preview draft',
      title: 'A tool is helpful until it starts deciding what deserves your focus.',
      excerpt: 'New software keeps making tasks faster, yet speed alone doesn’t guarantee better days. The real craft is choosing tools that deepen your thinking instead of fragmenting it into smaller loops.',
      prompt: 'Notice which tools leave you feeling steadier after you close them.'
    },
    {
      id: 'business',
      label: 'Business',
      overlaps: ['Finance', 'Design'],
      badge: 'Preview draft',
      title: 'Trust compounds slower than hype, and lasts much longer.',
      excerpt: 'Short-term tactics can win a click, but durable work is built on keeping small promises repeatedly — clear pricing, honest communication and products that do what they say.',
      prompt: 'Reputation is simply how consistently reality matches the story you told.'
    },
    {
      id: 'personal-development',
      label: 'Personal development',
      overlaps: ['Psychology', 'Human behavior'],
      badge: 'Preview draft',
      title: 'Consistency is less dramatic than intensity, and far kinder.',
      excerpt: 'It’s tempting to redesign an entire life on a Sunday evening. It’s far more effective to keep one modest habit small enough that you can still protect it on a difficult Tuesday.',
      prompt: 'Progress hides in ordinary days done with patience.'
    },
    {
      id: 'faith',
      label: 'Faith',
      overlaps: ['Personal development', 'Finance'],
      badge: 'Preview draft',
      title: 'Humility frees you from having to pretend you are in control.',
      excerpt: 'Working hard matters, and planning is wise — yet so much of life rests beyond what we can guarantee. Faith brings steadiness by reminding us that our worth isn’t measured solely by output.',
      prompt: 'Peace grows where careful effort meets honest trust.'
    }
  ],

  // Sample issue card with expandable inline preview (draft example)
  sampleIssue: {
    label: 'Preview draft · Issue 00',
    topicLabel: 'Design & Human behavior',
    title: 'Leaving margin in an age of full calendars',
    excerpt: 'Why the blank space on a page — and the unscheduled hour in a week — often does the most important work.',
    readTime: 'Approx. 2 min read',
    paragraphs: [
      'When you look at a well-made page, it’s easy to credit the typeface or the words. More often, what makes it calm to read is the space left empty. Margin gives the eye somewhere to rest so the sentence in front of you can actually land.',
      'Our schedules rarely get that same generosity. Every free slot looks like an invitation to squeeze in one more call, one more reply, one more errand. On paper it feels efficient. In practice, removing margin makes every small surprise feel like an emergency.',
      'The same pattern shows up with money, attention and energy. A little buffer turns a setback into an inconvenience instead of a crisis. A short pause before responding turns a reaction into a considered choice.',
      'Margin doesn’t mean doing less that matters. It means protecting the quiet room required to notice what matters in the first place — and giving your best work and relationships enough air to breathe.'
    ],
    closingNote: 'This is an early preview draft to share the tone and style of the newsletter. Final launch essays are still being written.'
  },

  faq: {
    heading: 'Questions',
    items: [
      {
        question: 'How much does it cost?',
        answer: 'It’s free. Joining the waitlist doesn’t ask for payment details, and the newsletter launches as a free read.'
      },
      {
        question: 'When will the first issue arrive?',
        answer: 'There isn’t a fixed launch date yet. Joining the waitlist simply saves your spot so you receive the very first issue once it’s ready — no filler emails in between.'
      },
      {
        question: 'Can I unsubscribe later?',
        answer: 'Yes, anytime. Every issue will include a clear one-click unsubscribe link at the bottom so you stay in full control of your inbox.'
      }
    ]
  },

  closing: {
    heading: 'Join the waitlist for the first issue.',
    copy: "Money, people, faith, work, academics, art, design, technology, and everything in between. Newsletter by Emmanuel Osu.",
    buttonLabel: 'Join waitlist',
    privacyNote: "Free to join. Unsubscribe anytime.",
  },

  analytics: {
    // Respects browser Do Not Track and never sends email addresses to analytics.
    respectDoNotTrack: true
  }
};
