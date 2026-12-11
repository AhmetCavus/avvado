/** Texts of the admin site. `de.ts` has the same keys; the compiler checks it. */
export const en = {
  common: { language: "Language", themeLight: "Light theme", themeDark: "Dark theme" },
  auth: {
    title: "Sign in to avvado admin",
    failed: "Signing in did not work. Please try again.",
    action: "Sign in",
    hint: "Only operators of avvado can use this site.",
    account: "Account",
    signOut: "Sign out"
  },
  workspace: {
    nav: {
      sources: "Sources",
      processing: "Processing",
      settings: "Settings",
      accounts: "Accounts",
      mainSite: "To avvado"
    },
    noPermission: {
      title: "No permission for the admin site",
      body: "This account may use avvado, but not its admin site. Root can give an account the role admin for avvado.",
      mainSite: "Open avvado",
      tryAgain: "Try again",
      account: "Use another account",
      accountHint: "To use another account, sign out on yappai first."
    },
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
    poweredBy: "Powered by"
  }
};

export type Copy = typeof en;
