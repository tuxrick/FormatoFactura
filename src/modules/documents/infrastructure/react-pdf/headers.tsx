/* eslint-disable jsx-a11y/alt-text -- react-pdf images have no alt text */
import { Image, Text, View } from "@react-pdf/renderer";
import type { FormattedInvoice } from "@/modules/formats";
import { MUTED, RULE, WHITE, type Styles } from "./theme";

interface HeaderProps {
  document: FormattedInvoice;
  styles: Styles;
}

/** The company logo, or its name in its color when it has none. */
function Logo({ document, height, color }: { document: FormattedInvoice; height: number; color: string }) {
  const { logo } = document.design;
  if (logo) {
    return <Image src={{ data: Buffer.from(logo.data), format: logo.format }} style={{ height, objectFit: "contain" }} />;
  }
  return <Text style={{ fontWeight: "bold", fontSize: 13, color }}>{document.issuer.name}</Text>;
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
      <Text style={[styles.detailLabel, { marginRight: 0 }]}>{folio.label}:</Text>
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
  const stripe = design.accentColors.length > 0 ? design.accentColors : [design.primaryColor];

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
        <Text style={{ color: WHITE, fontSize: 18, fontWeight: "bold" }}>{document.title}</Text>
        <Logo document={document} height={36} color={WHITE} />
      </View>
      <View style={{ flexDirection: "row", height: 5, marginBottom: 8 }}>
        {stripe.map((color, index) => (
          <View key={`${color}-${index}`} style={{ flex: 1, backgroundColor: color }} />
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
        <Text style={[styles.partyName, { color: design.primaryColor, fontSize: 10 }]}>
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
        <Text style={{ color: MUTED, textAlign: "right", fontSize: 6 }}>CFDI 4.0</Text>
      </View>
    </View>
  );
}
