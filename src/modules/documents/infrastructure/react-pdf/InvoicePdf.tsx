/* eslint-disable jsx-a11y/alt-text -- react-pdf images have no alt text */
import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import type {
  AmountLine,
  FormattedInvoice,
  LabeledValue,
} from "@/modules/formats";
import { HEADERS } from "./headers";
import { splitIntoLines } from "./seal-lines";
import {
  createStyles,
  INK,
  LAYOUT_TOKENS,
  RULE,
  WHITE,
  type Styles,
} from "./theme";

interface SectionProps {
  document: FormattedInvoice;
  styles: Styles;
}

/**
 * Seals are long strings without spaces. They are printed in a fixed-width
 * font, cut into lines of this many characters, so no character is ever
 * hyphenated or lost. Fits the seal column of a letter page.
 */
const SEAL_CHARACTERS_PER_LINE = 120;

/** A section's title, drawn the way the company's layout draws them. */
function SectionTitle({
  document,
  children,
}: {
  document: FormattedInvoice;
  children: string;
}) {
  const { design } = document;
  const primary = design.primaryColor;
  const base = { fontWeight: "bold" as const, fontSize: 8, marginTop: 6 };
  switch (LAYOUT_TOKENS[design.layout].sectionTitle) {
    case "dark-bar":
      return (
        <Text
          style={[
            base,
            {
              backgroundColor: INK,
              color: WHITE,
              paddingVertical: 2.5,
              paddingHorizontal: 6,
            },
          ]}
        >
          {children}
        </Text>
      );
    case "underline":
      return (
        <Text
          style={[
            base,
            {
              color: primary,
              borderBottomWidth: 0.75,
              borderBottomColor: primary,
              paddingBottom: 1.5,
              marginBottom: 3,
              letterSpacing: 1,
            },
          ]}
        >
          {children}
        </Text>
      );
    case "heavy-rule":
      return (
        <Text
          style={[
            base,
            {
              borderBottomWidth: 2,
              borderBottomColor: INK,
              paddingBottom: 1.5,
              marginBottom: 3,
              letterSpacing: 0.5,
            },
          ]}
        >
          {children}
        </Text>
      );
    case "pill":
      return (
        <View style={{ flexDirection: "row", marginTop: 6, marginBottom: 3 }}>
          <Text
            style={{
              fontWeight: "bold",
              fontSize: 8,
              backgroundColor: primary,
              color: WHITE,
              borderRadius: 7,
              paddingVertical: 2,
              paddingHorizontal: 10,
            }}
          >
            {children}
          </Text>
        </View>
      );
    case "bar":
      return (
        <Text
          style={[
            base,
            {
              backgroundColor: primary,
              color: WHITE,
              textAlign: "center",
              paddingVertical: 2.5,
            },
          ]}
        >
          {children}
        </Text>
      );
  }
}

function DetailList({
  details,
  styles,
}: {
  details: LabeledValue[];
  styles: Styles;
}) {
  return (
    <View>
      {details.map((detail, index) => (
        <View key={`${detail.label}-${index}`} style={styles.detailRow}>
          <Text style={styles.detailLabel}>{detail.label}:</Text>
          <Text>{detail.value}</Text>
        </View>
      ))}
    </View>
  );
}

function Parties({ document, styles }: SectionProps) {
  const { recipient } = document;
  return (
    <View style={[styles.row, styles.section]}>
      <View style={{ flex: 3, paddingRight: 10 }}>
        {LAYOUT_TOKENS[document.design.layout].sectionTitle === "bar" ? (
          <Text style={styles.label}>CLIENTE</Text>
        ) : (
          <SectionTitle document={document}>CLIENTE</SectionTitle>
        )}
        <Text style={styles.partyName}>{recipient.name}</Text>
        <Text>RFC: {recipient.rfc}</Text>
        {recipient.lines.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </View>
      <View style={{ flex: 2 }}>
        {/* Folio and issue date are already in the header. */}
        <DetailList details={document.fiscalDetails.slice(2)} styles={styles} />
      </View>
    </View>
  );
}

function Description({ document, styles }: SectionProps) {
  const { paragraphs, details } = document.description;
  return (
    <View>
      <SectionTitle document={document}>DESCRIPCIÓN</SectionTitle>
      <View style={styles.descriptionBox}>
        {paragraphs.map((paragraph, index) => (
          <Text key={index} style={styles.paragraph}>
            {paragraph}
          </Text>
        ))}
        {details.map((detail, index) => (
          <Text key={`${detail.label}-${index}`}>
            <Text style={styles.bold}>{detail.label}: </Text>
            {detail.value}
          </Text>
        ))}
      </View>
    </View>
  );
}

interface AmountRowsProps {
  lines: AmountLine[];
  styles: Styles;
  labelWidth?: number;
  /** Bolds the last line: the total the rows add up to. */
  emphasizeLast?: boolean;
  /** Prints the last line on the company color instead of in bold. */
  inverseLast?: boolean;
}

function AmountRows({
  lines,
  styles,
  labelWidth,
  emphasizeLast = false,
  inverseLast = false,
}: AmountRowsProps) {
  return (
    <>
      {lines.map((line, index) => {
        const last = emphasizeLast && index === lines.length - 1;
        const emphasis = last
          ? inverseLast
            ? styles.inverseTotal
            : styles.bold
          : {};
        return (
          <View key={`${line.label}-${index}`} style={styles.amountRow}>
            <Text
              style={[
                styles.amountLabel,
                labelWidth ? { width: labelWidth } : {},
                emphasis,
              ]}
            >
              {line.label}
            </Text>
            <Text style={[styles.amountValue, emphasis]}>{line.amount}</Text>
          </View>
        );
      })}
    </>
  );
}

function Breakdown({ document, styles }: SectionProps) {
  return (
    <View style={[styles.row, styles.section]}>
      <View style={[{ width: 270 }, styles.amountsBox]}>
        {document.estimate.map((group, index) => (
          <View key={index} style={styles.amountGroup}>
            <AmountRows
              lines={group}
              styles={styles}
              emphasizeLast={index === document.estimate.length - 1}
            />
          </View>
        ))}
      </View>
      <View style={{ flex: 1, paddingLeft: 16, justifyContent: "center" }}>
        {document.bankLines.length > 0 && (
          <Text style={styles.label}>DATOS BANCARIOS</Text>
        )}
        {document.bankLines.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </View>
    </View>
  );
}

/**
 * How wide each budget key column is, by its longest text: a long project
 * name gets room instead of stretching its row down the page.
 */
export function budgetKeyColumnWidths(
  columns: string[],
  rows: string[][],
): number[] {
  return columns.map((column, index) => {
    const cells = [column, ...rows.map((row) => row[index] ?? "")];
    const longest = Math.max(...cells.map((cell) => cell.length));
    // A word cannot wrap, so the longest one sets the least width, e.g. "EJ-OBRAS-089-2026".
    const longestWord = Math.max(
      ...cells.flatMap((cell) => cell.split(/\s+/).map((word) => word.length)),
    );
    return Math.min(Math.max(longest / 12, longestWord / 8, 1), 4);
  });
}

function BudgetKey({ document, styles }: SectionProps) {
  if (!document.budgetKey) return null;
  const { columns, rows } = document.budgetKey;
  const widths = budgetKeyColumnWidths(columns, rows);
  return (
    <View style={styles.section} wrap={false}>
      <SectionTitle document={document}>CLAVE PRESUPUESTAL</SectionTitle>
      <View style={{ borderWidth: 0.5, borderColor: RULE }}>
        {[columns, ...rows].map((cells, row) => (
          <View
            key={row}
            style={[
              styles.row,
              row < rows.length
                ? { borderBottomWidth: 0.5, borderBottomColor: RULE }
                : {},
            ]}
          >
            {cells.map((cell, index) => (
              <Text
                key={index}
                style={[
                  styles.tableCell,
                  { flex: widths[index] },
                  row === 0 ? styles.bold : {},
                ]}
              >
                {cell}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

function FiscalSummary({ document, styles }: SectionProps) {
  return (
    <View style={[styles.row, styles.section]} wrap={false}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <View style={[styles.row, { marginBottom: 6 }]}>
          <Text style={[styles.label, { width: 108 }]}>IMPORTE CON LETRA</Text>
          <Text style={{ flex: 1 }}>{document.amountInWords}</Text>
        </View>
        {document.paymentDetails.map((detail) => (
          <View key={detail.label} style={styles.row}>
            <Text style={[styles.label, { width: 108 }]}>{detail.label}</Text>
            <Text style={{ flex: 1 }}>{detail.value}</Text>
          </View>
        ))}
      </View>
      <View style={{ width: 230 }}>
        <AmountRows
          lines={document.cfdiSummary}
          styles={styles}
          labelWidth={155}
          emphasizeLast
          inverseLast={
            LAYOUT_TOKENS[document.design.layout].totalRow === "inverse"
          }
        />
      </View>
    </View>
  );
}

function Seals({
  document,
  styles,
  qrDataUrl,
}: SectionProps & { qrDataUrl: string }) {
  const seals = [
    { title: "SELLO DIGITAL DEL CFDI", text: document.seals.cfdi },
    { title: "SELLO DIGITAL DEL SAT", text: document.seals.sat },
    {
      title: "CADENA ORIGINAL DEL COMPLEMENTO DE CERTIFICACIÓN DIGITAL DEL SAT",
      text: document.seals.originalChain,
    },
  ];
  return (
    <View style={[styles.row, styles.section]} wrap={false}>
      <Image
        src={qrDataUrl}
        style={{ width: 92, height: 92, marginRight: 10 }}
      />
      <View style={{ flex: 1 }}>
        {seals.map((seal) => (
          <View key={seal.title}>
            <Text style={styles.sealTitle}>{seal.title}</Text>
            <Text style={styles.seal}>
              {splitIntoLines(seal.text, SEAL_CHARACTERS_PER_LINE).join("\n")}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Signatures({ document, styles }: SectionProps) {
  return (
    <View style={[styles.row, { marginTop: 8 }]} wrap={false}>
      {document.signatures.map((signature, index) => (
        <View key={`${signature.name}-${index}`} style={styles.signature}>
          <Text style={{ minHeight: 9 }}>{signature.heading ?? ""}</Text>
          <View style={styles.signatureLine} />
          <Text style={styles.bold}>{signature.name}</Text>
          {signature.lines.map((line) => (
            <Text key={line}>{line}</Text>
          ))}
        </View>
      ))}
    </View>
  );
}

export interface InvoicePdfProps {
  document: FormattedInvoice;
  qrDataUrl: string;
}

/** The whole invoice: the company's header, then the body every layout shares. */
export function InvoicePdf({ document, qrDataUrl }: InvoicePdfProps) {
  const styles = createStyles(document.design);
  const Header = HEADERS[document.design.layout];
  const title = [document.title, document.seriesFolio, document.issuer.name]
    .filter(Boolean)
    .join(" ");

  return (
    <Document
      title={title}
      author={document.issuer.name}
      creator="FormatoFactura"
      producer="FormatoFactura"
    >
      <Page size="LETTER" style={styles.page}>
        {document.design.layout === "frame" && (
          <View
            fixed
            style={{
              position: "absolute",
              top: 10,
              bottom: 10,
              left: 14,
              right: 14,
              borderWidth: 1.5,
              borderColor: document.design.primaryColor,
            }}
          />
        )}
        <Header document={document} styles={styles} />
        <Parties document={document} styles={styles} />
        <Description document={document} styles={styles} />
        <Breakdown document={document} styles={styles} />
        <BudgetKey document={document} styles={styles} />
        <FiscalSummary document={document} styles={styles} />
        <Seals document={document} styles={styles} qrDataUrl={qrDataUrl} />
        <Signatures document={document} styles={styles} />
        <Text style={styles.footer}>
          Este documento es una representación impresa de un CFDI.
        </Text>
      </Page>
    </Document>
  );
}
