/* eslint-disable jsx-a11y/alt-text -- react-pdf images have no alt text */
import { Image, Text, View } from "@react-pdf/renderer";
import type { FormattedInvoice } from "@/modules/formats";
import type { LayoutName } from "@/modules/formats";
import { INK, MUTED, RULE, WHITE, type Styles } from "./theme";

interface HeaderProps {
  document: FormattedInvoice;
  styles: Styles;
}

/** The company logo, or its name in its color when it has none. */
function Logo({
  document,
  height,
  color,
}: {
  document: FormattedInvoice;
  height: number;
  color: string;
}) {
  const { logo } = document.design;
  if (logo) {
    return (
      <Image
        src={{ data: Buffer.from(logo.data), format: logo.format }}
        style={{ height, objectFit: "contain" }}
      />
    );
  }
  return (
    <Text style={{ fontWeight: "bold", fontSize: 13, color }}>
      {document.issuer.name}
    </Text>
  );
}

function IssuerLines({ document }: { document: FormattedInvoice }) {
  return (
    <>
      <Text>RFC: {document.issuer.rfc}</Text>
      {document.issuer.lines.map((line) => (
        <Text key={line}>{line}</Text>
      ))}
    </>
  );
}

/** Number, issue date and fiscal folio; the folio goes on its own line, it is long. */
function TitleBlock({ document, styles }: HeaderProps) {
  const [folio, issuedAt] = document.fiscalDetails;
  return (
    <View>
      {document.seriesFolio !== "" && (
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>No. DE {document.title}:</Text>
          <Text>{document.seriesFolio}</Text>
        </View>
      )}
      <View style={styles.detailRow}>
        <Text style={styles.detailLabel}>{issuedAt.label}:</Text>
        <Text>{issuedAt.value}</Text>
      </View>
      <Text style={[styles.detailLabel, { marginRight: 0 }]}>
        {folio.label}:
      </Text>
      <Text style={{ textAlign: "right" }}>{folio.value}</Text>
    </View>
  );
}

/**
 * Band layout: a full-width band in the company color with the title and
 * logo, a stripe of accent colors, then the issuer.
 */
export function BandHeader({ document, styles }: HeaderProps) {
  const { design } = document;
  const stripe =
    design.accentColors.length > 0
      ? design.accentColors
      : [design.primaryColor];

  return (
    <View>
      <View
        style={{
          backgroundColor: design.primaryColor,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: 14,
          paddingVertical: 8,
          minHeight: 46,
        }}
      >
        <Text style={{ color: WHITE, fontSize: 18, fontWeight: "bold" }}>
          {document.title}
        </Text>
        <Logo document={document} height={36} color={WHITE} />
      </View>
      <View style={{ flexDirection: "row", height: 5, marginBottom: 8 }}>
        {stripe.map((color, index) => (
          <View
            key={`${color}-${index}`}
            style={{ flex: 1, backgroundColor: color }}
          />
        ))}
      </View>
      <View style={styles.row}>
        <View style={{ flex: 3 }}>
          <Text style={styles.partyName}>{document.issuer.name}</Text>
          <IssuerLines document={document} />
        </View>
        <View style={{ flex: 2 }}>
          <TitleBlock document={document} styles={styles} />
        </View>
      </View>
    </View>
  );
}

/**
 * Classic layout: logo on the left, issuer in the middle and the title box
 * on the right, over a rule in the company color.
 */
export function ClassicHeader({ document, styles }: HeaderProps) {
  const { design } = document;

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        borderBottomWidth: 1.5,
        borderBottomColor: design.primaryColor,
        paddingBottom: 8,
      }}
    >
      <View style={{ width: 130, paddingRight: 10 }}>
        <Logo document={document} height={56} color={design.primaryColor} />
      </View>
      <View style={{ flex: 1, paddingRight: 8 }}>
        <Text
          style={[
            styles.partyName,
            { color: design.primaryColor, fontSize: 10 },
          ]}
        >
          {document.issuer.name}
        </Text>
        <IssuerLines document={document} />
      </View>
      <View
        style={{
          width: 200,
          borderWidth: 0.75,
          borderColor: RULE,
          padding: 6,
        }}
      >
        <Text
          style={{
            fontWeight: "bold",
            fontSize: 13,
            color: design.primaryColor,
            textAlign: "right",
            lineHeight: 1.1,
            marginBottom: 4,
          }}
        >
          {document.title}
        </Text>
        <TitleBlock document={document} styles={styles} />
        <Text style={{ color: MUTED, textAlign: "right", fontSize: 6 }}>
          CFDI 4.0
        </Text>
      </View>
    </View>
  );
}

/** Label and value in two cells, for the boxed title of the form layout. */
function Cell({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        borderTopWidth: 0.75,
        borderTopColor: INK,
      }}
    >
      <Text
        style={{
          width: 78,
          backgroundColor: color,
          color: WHITE,
          fontWeight: "bold",
          padding: 2,
          textAlign: "right",
        }}
      >
        {label}
      </Text>
      <Text style={{ flex: 1, padding: 2, textAlign: "center" }}>{value}</Text>
    </View>
  );
}

/**
 * Form layout: logo on the left, the issuer centered, and on the right a
 * boxed table whose labels sit on dark cells, like a printed form.
 */
export function FormHeader({ document }: HeaderProps) {
  const [folio, issuedAt] = document.fiscalDetails;
  const dark = document.design.primaryColor;
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", paddingBottom: 6 }}
    >
      <View style={{ width: 120, paddingRight: 8 }}>
        <Logo document={document} height={52} color={dark} />
      </View>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          paddingHorizontal: 6,
          textAlign: "center",
        }}
      >
        <Text style={{ fontWeight: "bold", fontSize: 9.5 }}>
          {document.issuer.name}
        </Text>
        {document.issuer.lines.map((line) => (
          <Text key={line} style={{ textAlign: "center" }}>
            {line}
          </Text>
        ))}
        <Text style={{ fontWeight: "bold" }}>R.F.C. {document.issuer.rfc}</Text>
      </View>
      <View style={{ width: 210, borderWidth: 0.75, borderColor: INK }}>
        <Text
          style={{
            backgroundColor: dark,
            color: WHITE,
            fontWeight: "bold",
            fontSize: 10,
            textAlign: "center",
            padding: 3,
          }}
        >
          {document.title}
          {document.seriesFolio !== "" ? `  ${document.seriesFolio}` : ""}
        </Text>
        <Cell label={issuedAt.label} value={issuedAt.value} color={dark} />
        <View
          style={{
            borderTopWidth: 0.75,
            borderTopColor: INK,
            padding: 2,
            alignItems: "center",
          }}
        >
          <Text style={{ fontWeight: "bold" }}>{folio.label}</Text>
          <Text>{folio.value}</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Ledger layout: logo, issuer and a plain grid of the voucher's data, closed
 * by a heavy black rule and a thin one in the company color.
 */
export function LedgerHeader({ document, styles }: HeaderProps) {
  const { design } = document;
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          paddingBottom: 6,
        }}
      >
        <View style={{ width: 110, paddingRight: 10 }}>
          <Logo document={document} height={58} color={INK} />
        </View>
        <View style={{ flex: 1, paddingRight: 8 }}>
          <Text
            style={{
              fontWeight: "bold",
              color: MUTED,
              fontSize: 6.5,
              letterSpacing: 1,
            }}
          >
            EMISOR
          </Text>
          <Text style={[styles.partyName, { fontSize: 10 }]}>
            {document.issuer.name}
          </Text>
          <IssuerLines document={document} />
        </View>
        <View style={{ width: 200 }}>
          <Text
            style={{
              fontWeight: "bold",
              fontSize: 15,
              lineHeight: 1,
              textAlign: "right",
              letterSpacing: 2,
              marginBottom: 6,
            }}
          >
            {document.title}
          </Text>
          <TitleBlock document={document} styles={styles} />
        </View>
      </View>
      <View style={{ height: 3, backgroundColor: INK }} />
      <View
        style={{
          height: 1,
          backgroundColor: design.primaryColor,
          marginTop: 1.5,
        }}
      />
    </View>
  );
}

/**
 * Minimal layout: a large logo, the issuer in plain type and the title set
 * small and spaced on the right, over a single hairline.
 */
export function MinimalHeader({ document, styles }: HeaderProps) {
  return (
    <View
      style={{
        borderBottomWidth: 0.5,
        borderBottomColor: INK,
        paddingBottom: 8,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <View style={{ flex: 1 }}>
          <Logo document={document} height={62} color={INK} />
          <Text style={[styles.partyName, { marginTop: 6 }]}>
            {document.issuer.name}
          </Text>
          <IssuerLines document={document} />
        </View>
        <View style={{ width: 210 }}>
          <Text
            style={{
              fontSize: 11,
              letterSpacing: 4,
              textAlign: "right",
              marginBottom: 6,
            }}
          >
            {document.title}
          </Text>
          <TitleBlock document={document} styles={styles} />
        </View>
      </View>
    </View>
  );
}

/**
 * Rounded layout: the company name centered in its color, the logo on the
 * left and the voucher's data in a rounded box on the right.
 */
export function RoundedHeader({ document, styles }: HeaderProps) {
  const color = document.design.primaryColor;
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", paddingBottom: 6 }}
    >
      <View style={{ width: 110, paddingRight: 8 }}>
        <Logo document={document} height={60} color={color} />
      </View>
      <View style={{ flex: 1, alignItems: "center", paddingHorizontal: 8 }}>
        <Text
          style={{
            fontWeight: "bold",
            fontSize: 12,
            lineHeight: 1.1,
            color,
            textAlign: "center",
            marginBottom: 3,
          }}
        >
          {document.issuer.name}
        </Text>
        <Text style={{ textAlign: "center" }}>{document.issuer.rfc}</Text>
        {document.issuer.lines.map((line) => (
          <Text key={line} style={{ textAlign: "center", fontSize: 6.5 }}>
            {line}
          </Text>
        ))}
      </View>
      <View
        style={{
          width: 190,
          borderWidth: 1,
          borderColor: color,
          borderRadius: 8,
          padding: 7,
        }}
      >
        <Text
          style={{
            fontWeight: "bold",
            fontSize: 12,
            lineHeight: 1.1,
            color,
            textAlign: "right",
            marginBottom: 3,
          }}
        >
          {document.title}
        </Text>
        <TitleBlock document={document} styles={styles} />
      </View>
    </View>
  );
}

/**
 * Frame layout: a large spaced title in the company color with the issuer
 * under it, the logo and voucher data on the right, over a double rule. The
 * page itself gets a frame in the company color (see InvoicePdf).
 */
export function FrameHeader({ document, styles }: HeaderProps) {
  const { design } = document;
  const accent = design.accentColors[0] ?? design.primaryColor;
  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          paddingBottom: 6,
        }}
      >
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text
            style={{
              fontSize: 22,
              lineHeight: 1,
              letterSpacing: 5,
              color: design.primaryColor,
              marginBottom: 10,
            }}
          >
            {document.title}
          </Text>
          <Text style={styles.partyName}>{document.issuer.name}</Text>
          <IssuerLines document={document} />
        </View>
        <View style={{ width: 200, alignItems: "flex-end" }}>
          <Logo document={document} height={44} color={design.primaryColor} />
          <View style={{ marginTop: 6, width: "100%" }}>
            <TitleBlock document={document} styles={styles} />
          </View>
        </View>
      </View>
      <View style={{ height: 2, backgroundColor: design.primaryColor }} />
      <View style={{ height: 0.75, backgroundColor: accent, marginTop: 1.5 }} />
    </View>
  );
}

export const HEADERS: Record<
  LayoutName,
  (props: HeaderProps) => React.ReactElement
> = {
  band: BandHeader,
  classic: ClassicHeader,
  form: FormHeader,
  ledger: LedgerHeader,
  minimal: MinimalHeader,
  rounded: RoundedHeader,
  frame: FrameHeader,
};
