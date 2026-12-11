import type { Copy } from "./en";

export const de: Copy = {
  common: { language: "Sprache", themeLight: "Helles Design", themeDark: "Dunkles Design" },
  auth: {
    title: "Bei avvado Admin anmelden",
    failed: "Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.",
    action: "Anmelden",
    hint: "Nur wer avvado betreibt, kann diese Seite nutzen.",
    account: "Konto",
    signOut: "Abmelden"
  },
  workspace: {
    nav: {
      sources: "Quellen",
      processing: "Verarbeitung",
      settings: "Einstellungen",
      accounts: "Konten",
      mainSite: "Zu avvado"
    },
    noPermission: {
      title: "Keine Berechtigung für den Admin-Bereich",
      body: "Dieses Konto darf avvado nutzen, aber nicht den Admin-Bereich. Root kann einem Konto die Rolle admin für avvado geben.",
      mainSite: "avvado öffnen",
      tryAgain: "Erneut versuchen",
      account: "Anderes Konto verwenden",
      accountHint: "Für ein anderes Konto meldest du dich zuerst bei yappai ab."
    },
    capabilities: {
      "smb.sources": {
        title: "SMB-Ordner",
        body: "Verbinde Ordner auf deinem eigenen Netzwerkspeicher (NAS), damit avvado dort Dokumente findet."
      },
      "ai.raised": {
        title: "Mehr KI-Analysen",
        body: "Ein höheres Tageslimit für KI-Analysen, zum Beispiel um ein größeres Archiv abzuarbeiten."
      }
    },
    accounts: {
      title: "Konten",
      subtitle: "Alle, die sich angemeldet haben, und was sie nutzen dürfen",
      empty: "Bisher hat sich niemand angemeldet.",
      operator: "Betreiber",
      operatorHint: "Betreiber haben jede Berechtigung.",
      lastSeen: "Zuletzt gesehen am {date}",
      grantedBy: "Vergeben von {name} am {date}",
      openRequest: "Fragt nach {capability}",
      approve: "Zustimmen",
      decline: "Ablehnen",
      grant: "Vergeben",
      revoke: "Entziehen",
      noNote: "Keine Notiz."
    }
  },
  legal: {
    label: "Rechtliches",
    names: { privacy: "Datenschutz", terms: "AGB", imprint: "Impressum" },
    poweredBy: "Powered by"
  }
};
