import { StyleSheet } from "@react-pdf/renderer";
import type { CompanyDesign, LayoutName } from "@/modules/formats";

/** Neutral colors shared by every design; the company adds its own on top. */
export const INK = "#111111";
export const MUTED = "#555555";
export const RULE = "#c8c8c8";
export const SOFT = "#f1f1f1";
export const WHITE = "#ffffff";

/**
 * What sets one layout apart beyond its header, so two companies never get
 * the same page with different colors.
 */
export interface LayoutTokens {
  /** Built-in PDF fonts: nothing to download or embed. */
  font: "Helvetica" | "Times-Roman";
  /**
   * - `bar`: a band in the company color, centered.
   * - `dark-bar`: a black band, left-aligned, like a ledger.
   * - `underline`: the title in the company color over a thin rule.
   * - `pill`: the title on a rounded tag in the company color.
   * - `heavy-rule`: the title in black over a thick black rule.
   */
  sectionTitle: "bar" | "dark-bar" | "underline" | "pill" | "heavy-rule";
  /** The box around the description: a soft fill, a frame, rounded or none. */
  descriptionBox: "soft" | "outlined" | "rounded" | "plain";
  /** The box around the estimate breakdown. */
  amountsBox: "none" | "outlined" | "rounded";
  /** Whether the CFDI's own totals end in a row in the company color. */
  totalRow: "bold" | "inverse";
  /** Labels such as "CLIENTE" or "USO CFDI": in the company color or black. */
  labelColor: "primary" | "ink";
  /** Rounded corners, in points, of the boxes that have them. */
  radius: number;
}

export const LAYOUT_TOKENS: Record<LayoutName, LayoutTokens> = {
  band: {
    font: "Helvetica",
    sectionTitle: "bar",
    descriptionBox: "soft",
    amountsBox: "none",
    totalRow: "bold",
    labelColor: "primary",
    radius: 0,
  },
  classic: {
    font: "Helvetica",
    sectionTitle: "bar",
    descriptionBox: "soft",
    amountsBox: "none",
    totalRow: "bold",
    labelColor: "primary",
    radius: 0,
  },
  form: {
    font: "Helvetica",
    sectionTitle: "dark-bar",
    descriptionBox: "outlined",
    amountsBox: "outlined",
    totalRow: "inverse",
    labelColor: "ink",
    radius: 0,
  },
  ledger: {
    font: "Helvetica",
    sectionTitle: "heavy-rule",
    descriptionBox: "plain",
    amountsBox: "none",
    totalRow: "inverse",
    labelColor: "ink",
    radius: 0,
  },
  minimal: {
    font: "Times-Roman",
    sectionTitle: "underline",
    descriptionBox: "plain",
    amountsBox: "none",
    totalRow: "bold",
    labelColor: "ink",
    radius: 0,
  },
  rounded: {
    font: "Helvetica",
    sectionTitle: "pill",
    descriptionBox: "rounded",
    amountsBox: "rounded",
    totalRow: "bold",
    labelColor: "primary",
    radius: 8,
  },
  frame: {
    font: "Times-Roman",
    sectionTitle: "underline",
    descriptionBox: "outlined",
    amountsBox: "outlined",
    totalRow: "inverse",
    labelColor: "primary",
    radius: 0,
  },
};

/** Styles of a document, after its layout and tinted with the company's primary color. */
export function createStyles(design: CompanyDesign) {
  const primary = design.primaryColor;
  const tokens = LAYOUT_TOKENS[design.layout];
  const labelColor = tokens.labelColor === "primary" ? primary : INK;

  const descriptionBox = {
    soft: { backgroundColor: SOFT, paddingHorizontal: 8, paddingVertical: 6 },
    outlined: {
      borderWidth: 0.75,
      borderColor: INK,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    rounded: {
      borderWidth: 1,
      borderColor: primary,
      borderRadius: tokens.radius,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    plain: { paddingHorizontal: 2, paddingVertical: 4 },
  }[tokens.descriptionBox];

  const amountsBox = {
    none: {},
    outlined: { borderWidth: 0.75, borderColor: INK, padding: 6 },
    rounded: {
      borderWidth: 1,
      borderColor: primary,
      borderRadius: tokens.radius,
      padding: 8,
    },
  }[tokens.amountsBox];

  return StyleSheet.create({
    page: {
      paddingVertical: 20,
      paddingHorizontal: 30,
      fontFamily: tokens.font,
      fontSize: tokens.font === "Times-Roman" ? 8 : 7.5,
      color: INK,
      lineHeight: 1.3,
    },
    row: { flexDirection: "row" },
    bold: { fontWeight: "bold" },
    muted: { color: MUTED },
    section: { marginTop: 6 },
    label: { fontWeight: "bold", color: labelColor },
    partyName: { fontWeight: "bold", fontSize: 8.5, marginBottom: 1 },
    detailRow: {
      flexDirection: "row",
      justifyContent: "flex-end",
      marginBottom: 0.5,
    },
    detailLabel: {
      fontWeight: "bold",
      color: labelColor,
      marginRight: 4,
      textAlign: "right",
    },
    descriptionBox,
    amountsBox,
    paragraph: { marginBottom: 4, textAlign: "justify" },
    amountRow: { flexDirection: "row", marginBottom: 0.5 },
    amountLabel: { width: 175 },
    amountValue: { width: 75, textAlign: "right" },
    amountGroup: { marginBottom: 4 },
    inverseTotal: {
      backgroundColor: primary,
      color: WHITE,
      fontWeight: "bold",
      paddingVertical: 1.5,
      paddingHorizontal: 3,
    },
    tableCell: {
      borderRightWidth: 0.5,
      borderRightColor: RULE,
      paddingVertical: 2,
      paddingHorizontal: 1,
      textAlign: "center",
      fontSize: 6,
    },
    seal: {
      fontFamily: "Courier",
      fontSize: 5.5,
      lineHeight: 1.15,
      color: MUTED,
      marginBottom: 3,
    },
    sealTitle: {
      fontWeight: "bold",
      fontSize: 6.5,
      color: labelColor,
      marginBottom: 1,
    },
    signature: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: 6,
      textAlign: "center",
    },
    signatureLine: {
      borderTopWidth: 0.75,
      borderTopColor: INK,
      width: "90%",
      marginTop: 24,
      marginBottom: 2,
    },
    footer: { marginTop: 6, textAlign: "center", fontSize: 6.5, color: MUTED },
  });
}

export type Styles = ReturnType<typeof createStyles>;
