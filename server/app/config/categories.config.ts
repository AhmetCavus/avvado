export const defaultCategories = [
  {
    id: "arbeit_und_beruf",
    key: "arbeit_und_beruf",
    label: "Arbeit & Beruf",
    folderName: "arbeit_und_beruf",
    scanInboxPath: "/documents/arbeit_und_beruf/scan-inbox",
    importPath: "/documents/arbeit_und_beruf/mayan-import",
    documentType: "Arbeit",
    cabinet: "Arbeit",
    baseTags: ["payroll", "steuer", "arbeitgeber"],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: "fahrzeuge",
    key: "fahrzeuge",
    label: "Fahrzeuge",
    folderName: "02.fahrzeuge",
    scanInboxPath: "/documents/02.fahrzeuge/scan-inbox",
    importPath: "/documents/02.fahrzeuge/mayan-import",
    documentType: "Fahrzeug",
    cabinet: "Fahrzeuge",
    baseTags: ["autoversicherung", "auto"],
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];
