/** Texts of the public pages. `de.ts` has the same keys; the compiler checks it. */
export const en = {
  common: { language: "Language", themeLight: "Light theme", themeDark: "Dark theme" },
  auth: {
    title: "Sign in to avvado",
    failed: "Signing in did not work. Please try again.",
    action: "Sign in",
    hint: "You sign in with your yappai account on auth.yappai.de.",
    account: "Account",
    signOut: "Sign out"
  },
  landing: {
    eyebrow: "Your assistant for documents",
    titleLead: "Your documents.",
    titleNext: "Already",
    titleAccent: "read.",
    lead: "Add your PDFs. avvado reads them, keeps them in your own archive and tells you what they are about and what you have to do.",
    open: "Open workspace",
    login: "Log in",
    signup: "Create account",
    tourLink: "See how it works",
    demo: {
      label: "Animated example of avvado reading a letter",
      caption: "See avvado at work. Pick a question.",
      you: "You",
      nextStep: "Next step",
      thinking: "avvado is reading",
      title: "Electricity bill 2026",
      scenes: [
        {
          say: "What just arrived?",
          action: "Text extracted",
          reply: "A two-page PDF from your electricity supplier. I have read its text.",
          badge: "New",
          meta: "Household · scan-0412.pdf",
          step: "Find out what it is about"
        },
        {
          say: "What is it about?",
          action: "Summary written",
          reply: "Your yearly electricity bill. You used more than last year, so there is an additional payment of €84.20.",
          badge: "Invoice",
          meta: "Household · electricity, invoice",
          step: "Check what has to be done"
        },
        {
          say: "What do I have to do?",
          action: "To-do suggested",
          reply: "Pay €84.20 by 20 December. The new monthly amount applies from January.",
          badge: "Ready",
          meta: "Household · due 20 December",
          step: "Pay the electricity bill"
        }
      ]
    },
    stepsTitle: "Three things. That’s all.",
    steps: [
      { title: "Add your PDFs", body: "Upload bills, contracts and letters. They go into an archive that belongs to you alone." },
      { title: "avvado reads along", body: "avvado extracts the text, sums it up and finds what has to be done by when." },
      { title: "You decide", body: "Check the suggestions, tick off your to-dos and download the original whenever you need it." }
    ],
    facts: ["Read by AI", "Self-hosted", "Your own archive", "PDF documents"],
    tour: {
      eyebrow: "In action",
      title: "From letter to to-do",
      lead: "Captured in avvado itself, with sample documents.",
      items: [
        {
          title: "Everything at a glance",
          body: "See what was read, what is due soon and where something needs your attention.",
          alt: "The avvado dashboard with document counts and recent documents"
        },
        {
          title: "The gist, not the paperwork",
          body: "Each document gets a summary, a clear title, tags and suggested to-dos with their due dates.",
          alt: "A processed document with summary, tags and suggested to-dos"
        }
      ]
    },
    privacy: {
      eyebrow: "Privacy",
      title: "Your archive stays yours",
      items: [
        { title: "One archive per person", body: "Other users cannot see your documents, summaries or to-dos." },
        { title: "Read, not remembered", body: "The AI agent gets a document’s text to sum it up. avvado asks it to keep nothing." },
        { title: "Deleted means deleted", body: "Delete a document and its file and results go with it. Delete your account and the whole archive goes." }
      ]
    },
    call: { title: "What is waiting in your letters?", lead: "Let avvado read it first." },
    tagline: "avvado · your companion for documents."
  },
  workspace: {
    nav: { access: "Access", accounts: "Accounts" },
    status: { waitingAi: "Waiting for AI" },
    waitingAi:
      "The text was read. The AI analysis waits because today's limit is reached, and continues by itself after midnight.",
    capabilities: {
      "smb.sources": {
        title: "SMB folders",
        body: "Connect folders on your own network storage (NAS), so avvado can find documents there."
      },
      "ai.raised": {
        title: "More AI analyses",
        body: "A higher daily limit for AI analyses, for example to work through a larger archive."
      }
    },
    access: {
      title: "Access",
      subtitle: "What you can use in avvado",
      usageTitle: "AI analyses today",
      usageUnlimited: "No limit: you run this installation.",
      usage: "{used} of {limit} used",
      waiting: "{count} document(s) waiting for an analysis",
      resets: "Starts again at {time}",
      held: "You have this",
      requested: "Requested, waiting for an operator",
      declined: "Declined on {date}. You can ask again.",
      request: "Request",
      notePlaceholder: "Why do you need it? (optional)",
      send: "Send request",
      cancel: "Cancel",
      sent: "Your request was sent."
    },
    accounts: {
      title: "Accounts",
      subtitle: "Everyone who has signed in, and what they may use",
      empty: "Nobody has signed in yet.",
      operator: "Operator",
      operatorHint: "Operators hold every capability.",
      lastSeen: "Last seen {date}",
      grantedBy: "Given by {name} on {date}",
      openRequest: "Asks for {capability}",
      approve: "Approve",
      decline: "Decline",
      grant: "Give",
      revoke: "Take away",
      noNote: "No note."
    }
  },
  legal: {
    label: "Legal",
    names: { privacy: "Data privacy", terms: "Terms and conditions", imprint: "Imprint" },
    poweredBy: "Powered by",
    back: "Back to avvado",
    updated: "Last updated: 4 December 2026",
    missing: "The operator details for this installation have not been entered yet.",
    operator: "Operator",
    contact: "Contact",
    privacy: [
      { title: "Who is responsible", body: "The operator named in the imprint is responsible for processing your data." },
      {
        title: "What avvado stores",
        body: "The PDFs you add, and for each one its file name, a preview of its text and the suggestions made from it. Other users cannot see them. The operator runs the database and can technically access it. Everything is kept until you delete the document or your account; backups may hold it for longer."
      },
      {
        title: "Your account",
        body: "You sign in through yappio-auth, which keeps your name, email address and password. avvado never sees your password. It stores only your account’s id with your documents."
      },
      {
        title: "The AI agent",
        body: "When AI analysis is on, a document’s text is sent to the agent the operator connected. Depending on the agent’s model, the text is processed on this server or by the provider of that model. The operator can tell you which one is used."
      },
      {
        title: "Storage in your browser",
        body: "avvado sets no cookies and uses no tracking. Your browser remembers the language, the theme and, for the current tab, the state of your sign-in."
      },
      {
        title: "Your rights",
        body: "You can ask for access, correction, deletion or restriction, object to processing, and complain to a data protection supervisory authority."
      }
    ],
    terms: [
      { title: "The service", body: "avvado reads documents and suggests how to file them. It is a free demo without guaranteed availability, so keep your originals elsewhere too. The number and size of documents are limited." },
      { title: "Suggestions can be wrong", body: "Summaries, to-dos and due dates come from an AI model. Check the original document before you rely on them." },
      { title: "Your documents", body: "Your documents remain yours. Only add documents you are allowed to process." },
      {
        title: "Liability",
        body: "Liability is unlimited for intent and gross negligence and for injury to life, body or health. Otherwise it is limited to the extent the law allows."
      }
    ]
  }
};

export type Copy = typeof en;
