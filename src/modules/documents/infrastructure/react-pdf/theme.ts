import { StyleSheet } from "@react-pdf/renderer";
import type { CompanyDesign } from "@/modules/formats";

/** Neutral colors shared by every design; the company adds its own on top. */
export const INK = "#111111";
export const MUTED = "#555555";
export const RULE = "#c8c8c8";
export const SOFT = "#f1f1f1";
export const WHITE = "#ffffff";

export const FONT = "Helvetica";

/** Styles of a document, tinted with the company's primary color. */
export function createStyles(design: CompanyDesign) {
  const primary = design.primaryColor;

  return StyleSheet.create({
    page: {
      paddingVertical: 20,
      paddingHorizontal: 30,
      fontFamily: FONT,
      fontSize: 7.5,
      color: INK,
      lineHeight: 1.3,
    },
    row: { flexDirection: "row" },
    bold: { fontWeight: "bold" },
    muted: { color: MUTED },
    section: { marginTop: 6 },
    sectionBar: {
      backgroundColor: primary,
      color: WHITE,
      fontWeight: "bold",
      fontSize: 8,
      textAlign: "center",
      paddingVertical: 2.5,
      marginTop: 6,
    },
    label: { fontWeight: "bold", color: primary },
    partyName: { fontWeight: "bold", fontSize: 8.5, marginBottom: 1 },
    detailRow: { flexDirection: "row", justifyContent: "flex-end", marginBottom: 0.5 },
    detailLabel: { fontWeight: "bold", color: primary, marginRight: 4, textAlign: "right" },
    descriptionBox: { backgroundColor: SOFT, paddingHorizontal: 8, paddingVertical: 6 },
    paragraph: { marginBottom: 4, textAlign: "justify" },
    amountRow: { flexDirection: "row", marginBottom: 0.5 },
    amountLabel: { width: 175 },
    amountValue: { width: 75, textAlign: "right" },
    amountGroup: { marginBottom: 4 },
    tableCell: {
      borderRightWidth: 0.5,
      borderRightColor: RULE,
      paddingVertical: 2,
      paddingHorizontal: 1,
      textAlign: "center",
      fontSize: 6,
    },
    seal: { fontFamily: "Courier", fontSize: 5.5, lineHeight: 1.15, color: MUTED, marginBottom: 3 },
    sealTitle: { fontWeight: "bold", fontSize: 6.5, color: primary, marginBottom: 1 },
    signature: { flex: 1, alignItems: "center", paddingHorizontal: 6, textAlign: "center" },
    signatureLine: { borderTopWidth: 0.75, borderTopColor: INK, width: "90%", marginTop: 24, marginBottom: 2 },
    footer: { marginTop: 6, textAlign: "center", fontSize: 6.5, color: MUTED },
  });
}

export type Styles = ReturnType<typeof createStyles>;
