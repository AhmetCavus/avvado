import type { Copy } from "./en";

export const de: Copy = {
  common: { language: "Sprache", themeLight: "Helles Design", themeDark: "Dunkles Design" },
  auth: {
    title: "Bei avvado anmelden",
    failed: "Die Anmeldung hat nicht geklappt. Bitte versuche es noch einmal.",
    action: "Anmelden",
    hint: "Du meldest dich mit deinem yappai-Konto auf auth.yappai.de an.",
    account: "Konto",
    signOut: "Abmelden"
  },
  landing: {
    eyebrow: "Dein Assistent für Dokumente",
    titleLead: "Deine Dokumente.",
    titleNext: "Schon",
    titleAccent: "gelesen.",
    lead: "Füge deine PDFs hinzu. avvado liest sie, bewahrt sie in deinem eigenen Archiv auf und sagt dir, worum es geht und was zu tun ist.",
    open: "Arbeitsbereich öffnen",
    login: "Anmelden",
    signup: "Konto erstellen",
    tourLink: "So funktioniert es",
    demo: {
      label: "Animiertes Beispiel: avvado liest einen Brief",
      caption: "Sieh avvado bei der Arbeit zu. Wähle eine Frage.",
      you: "Du",
      nextStep: "Nächster Schritt",
      thinking: "avvado liest",
      title: "Stromrechnung 2026",
      scenes: [
        {
          say: "Was ist gerade angekommen?",
          action: "Text ausgelesen",
          reply: "Ein zweiseitiges PDF von deinem Stromanbieter. Den Text habe ich gelesen.",
          badge: "Neu",
          meta: "Haushalt · scan-0412.pdf",
          step: "Herausfinden, worum es geht"
        },
        {
          say: "Worum geht es?",
          action: "Zusammengefasst",
          reply: "Um deine Jahresabrechnung für Strom. Du hast mehr verbraucht als im Vorjahr und zahlst 84,20 € nach.",
          badge: "Rechnung",
          meta: "Haushalt · Strom, Rechnung",
          step: "Prüfen, was zu tun ist"
        },
        {
          say: "Was muss ich tun?",
          action: "Aufgabe vorgeschlagen",
          reply: "84,20 € bis zum 20. Dezember zahlen. Der neue Abschlag gilt ab Januar.",
          badge: "Fertig",
          meta: "Haushalt · fällig am 20. Dezember",
          step: "Stromrechnung bezahlen"
        }
      ]
    },
    stepsTitle: "Drei Dinge. Mehr nicht.",
    steps: [
      { title: "PDFs hinzufügen", body: "Lade Rechnungen, Verträge und Briefe hoch. Sie kommen in ein Archiv, das nur dir gehört." },
      { title: "avvado liest mit", body: "avvado liest den Text aus, fasst ihn zusammen und findet, was bis wann zu tun ist." },
      { title: "Du entscheidest", body: "Prüfe die Vorschläge, hake Aufgaben ab und lade das Original herunter, wann immer du es brauchst." }
    ],
    facts: ["Von KI gelesen", "Selbst gehostet", "Dein eigenes Archiv", "PDF-Dokumente"],
    tour: {
      eyebrow: "In Aktion",
      title: "Vom Brief zur Aufgabe",
      lead: "Aufgenommen in avvado selbst, mit Beispieldokumenten.",
      items: [
        {
          title: "Alles auf einen Blick",
          body: "Sieh, was gelesen wurde, was bald fällig ist und wo du gebraucht wirst.",
          alt: "Das avvado-Dashboard mit Übersicht und letzten Dokumenten"
        },
        {
          title: "Das Wesentliche statt Papierkram",
          body: "Jedes Dokument bekommt eine Zusammenfassung, einen klaren Titel, Schlagwörter und Aufgaben mit Fristen.",
          alt: "Ein gelesenes Dokument mit Zusammenfassung, Schlagwörtern und Aufgaben"
        }
      ]
    },
    privacy: {
      eyebrow: "Datenschutz",
      title: "Dein Archiv bleibt deins",
      items: [
        { title: "Ein Archiv pro Person", body: "Andere Nutzer sehen deine Dokumente, Zusammenfassungen und Aufgaben nicht." },
        { title: "Gelesen, nicht gemerkt", body: "Der KI-Agent bekommt den Text eines Dokuments, um ihn zusammenzufassen. Merken soll er sich nichts." },
        { title: "Gelöscht heißt gelöscht", body: "Löschst du ein Dokument, verschwinden auch Datei und Ergebnisse. Löschst du dein Konto, verschwindet das ganze Archiv." }
      ]
    },
    call: { title: "Was steht in deiner Post?", lead: "Lass avvado zuerst lesen." },
    tagline: "avvado · dein Begleiter für Dokumente."
  },
  workspace: {
    nav: { access: "Zugang", accounts: "Konten" },
    status: { waitingAi: "Wartet auf KI" },
    waitingAi:
      "Der Text wurde gelesen. Die KI-Analyse wartet, weil das heutige Limit erreicht ist, und geht nach Mitternacht von selbst weiter.",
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
    access: {
      title: "Zugang",
      subtitle: "Was du in avvado nutzen kannst",
      usageTitle: "KI-Analysen heute",
      usageUnlimited: "Kein Limit: Du betreibst diese Installation.",
      usage: "{used} von {limit} genutzt",
      waiting: "{count} Dokument(e) warten auf eine Analyse",
      resets: "Beginnt wieder um {time}",
      held: "Hast du",
      requested: "Angefragt, wartet auf einen Betreiber",
      declined: "Am {date} abgelehnt. Du kannst noch einmal fragen.",
      request: "Anfragen",
      notePlaceholder: "Wofür brauchst du es? (optional)",
      send: "Anfrage senden",
      cancel: "Abbrechen",
      sent: "Deine Anfrage wurde gesendet."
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
    poweredBy: "Powered by",
    back: "Zurück zu avvado",
    updated: "Stand: 4. Dezember 2026",
    missing: "Die Angaben zum Betreiber dieser Installation wurden noch nicht eingetragen.",
    operator: "Betreiber",
    contact: "Kontakt",
    privacy: [
      { title: "Wer verantwortlich ist", body: "Verantwortlich für die Verarbeitung deiner Daten ist der im Impressum genannte Betreiber." },
      {
        title: "Was avvado speichert",
        body: "Die PDFs, die du hinzufügst, und zu jedem den Dateinamen, eine Vorschau des Textes und die daraus entstandenen Vorschläge. Andere Nutzer sehen sie nicht. Der Betreiber verwaltet die Datenbank und hat technisch Zugriff darauf. Alles bleibt gespeichert, bis du das Dokument oder dein Konto löschst; in Sicherungskopien kann es länger erhalten bleiben."
      },
      {
        title: "Dein Konto",
        body: "Du meldest dich über yappio-auth an. Dort liegen Name, E-Mail-Adresse und Passwort. avvado sieht dein Passwort nie. Bei deinen Dokumenten wird nur die Kennung deines Kontos gespeichert."
      },
      {
        title: "Der KI-Agent",
        body: "Ist die KI-Analyse eingeschaltet, geht der Text eines Dokuments an den Agenten, den der Betreiber verbunden hat. Je nach Modell des Agenten wird der Text auf diesem Server oder beim Anbieter des Modells verarbeitet. Welches Modell genutzt wird, sagt dir der Betreiber."
      },
      {
        title: "Speicher in deinem Browser",
        body: "avvado setzt keine Cookies und verfolgt dich nicht. Dein Browser merkt sich Sprache, Design und für den aktuellen Tab den Stand deiner Anmeldung."
      },
      {
        title: "Deine Rechte",
        body: "Du kannst Auskunft, Berichtigung, Löschung oder Einschränkung verlangen, der Verarbeitung widersprechen und dich bei einer Datenschutzaufsichtsbehörde beschweren."
      }
    ],
    terms: [
      { title: "Der Dienst", body: "avvado liest Dokumente und schlägt vor, wie sie abgelegt werden. Es ist eine kostenlose Demo ohne zugesicherte Verfügbarkeit, bewahre deine Originale also auch anderswo auf. Anzahl und Größe der Dokumente sind begrenzt." },
      { title: "Vorschläge können falsch sein", body: "Zusammenfassungen, Aufgaben und Fristen stammen von einem KI-Modell. Prüfe das Originaldokument, bevor du dich darauf verlässt." },
      { title: "Deine Dokumente", body: "Deine Dokumente bleiben deine. Füge nur Dokumente hinzu, die du verarbeiten darfst." },
      {
        title: "Haftung",
        body: "Für Vorsatz und grobe Fahrlässigkeit sowie für Schäden an Leben, Körper oder Gesundheit wird unbeschränkt gehaftet. Im Übrigen ist die Haftung beschränkt, soweit das Gesetz es zulässt."
      }
    ]
  }
};
