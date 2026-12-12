import { Document, Font, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import dayjs from 'dayjs';
import { chunk } from 'lodash-es';
import type { ContextOptions, Field, Invoice, Profile } from '../lib/db';
import { computeInvoiceTotals, formatMoney, lineTotal } from '../lib/totals';

export type PrintableInvoice = Pick<
	Invoice,
	| 'number'
	| 'issueDate'
	| 'dueDate'
	| 'billTo'
	| 'project'
	| 'pricingMode'
	| 'lineItems'
	| 'lumpSumTotal'
	| 'taxRate'
	| 'otherCharges'
	| 'payments'
	| 'notes'
	| 'terms'
>;

export interface InvoicePdfProps {
	invoice: PrintableInvoice;
	profile: Pick<Profile, 'name' | 'tagline' | 'logo' | 'defaults'> | null;
	business: Field[];
	options: ContextOptions;
}

const LONG_WORD = 24;

// Wrap whole words (the default hyphenates emails and addresses mid-word), but still break
// very long unbroken strings like URLs so they can't run off the page
Font.registerHyphenationCallback((word) => (word.length > LONG_WORD ? chunk([...word], LONG_WORD).map((part) => part.join('')) : [word]));

const COLORS = {
	text: '#1f2328',
	muted: '#6b7280',
	faint: '#9ca3af',
	border: '#e5e7eb',
	tableHeader: '#f5f3f0',
	accent: '#b4532a',
	accentSoft: '#faf1ec',
};

const styles = StyleSheet.create({
	// Avoid lineHeight: on the page it hides the footer's page numbers, and on text it renders far
	// too loose (react-pdf quirks). The default spacing is already tight; margins add breathing room.
	page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 48, fontFamily: 'Helvetica', fontSize: 9.5, color: COLORS.text },

	footer: { position: 'absolute', bottom: 24, left: 48, right: 48, height: 12, flexDirection: 'row', justifyContent: 'space-between' },
	footerText: { fontSize: 7.5, color: COLORS.faint },

	header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 32 },
	business: { flex: 1 },
	logo: { maxWidth: 160, maxHeight: 56, objectFit: 'contain', marginBottom: 10 },
	businessName: { fontFamily: 'Helvetica-Bold', fontSize: 17 },
	tagline: { fontSize: 7.5, color: COLORS.muted, letterSpacing: 0.9, textTransform: 'uppercase', marginTop: 4 },
	businessFields: { marginTop: 12, color: COLORS.muted },

	titleBlock: { width: 200, alignItems: 'flex-end' },
	title: { fontFamily: 'Helvetica-Bold', fontSize: 24, letterSpacing: 2.5, lineHeight: 1, color: COLORS.accent },
	meta: { marginTop: 14, width: '100%' },
	metaRow: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 3 },
	metaLabel: { color: COLORS.muted, marginRight: 10 },
	metaValue: { fontFamily: 'Helvetica-Bold', textAlign: 'right' },
	amountDue: {
		marginTop: 10,
		width: '100%',
		backgroundColor: COLORS.accentSoft,
		borderRadius: 4,
		paddingVertical: 7,
		paddingHorizontal: 10,
		alignItems: 'flex-end',
	},
	amountDueLabel: { fontSize: 7.5, color: COLORS.accent, letterSpacing: 0.8, textTransform: 'uppercase' },
	amountDueValue: { fontFamily: 'Helvetica-Bold', fontSize: 16, color: COLORS.accent, marginTop: 2 },
	amountDueDate: { fontSize: 8.5, color: COLORS.muted, marginTop: 1 },

	rule: { borderBottomWidth: 1, borderBottomColor: COLORS.border, marginVertical: 18 },

	parties: { flexDirection: 'row', gap: 32 },
	party: { flex: 1 },
	sectionLabel: { fontFamily: 'Helvetica-Bold', fontSize: 7.5, color: COLORS.muted, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 },
	partyName: { fontFamily: 'Helvetica-Bold', fontSize: 11, marginBottom: 4 },
	fieldLine: { marginBottom: 3 },
	noteText: {},
	inlineLabel: { color: COLORS.muted },

	table: { marginTop: 20 },
	tableHeader: { flexDirection: 'row', backgroundColor: COLORS.tableHeader, paddingVertical: 6, paddingHorizontal: 8, borderRadius: 3 },
	th: { fontFamily: 'Helvetica-Bold', fontSize: 7.5, color: COLORS.muted, letterSpacing: 0.6, textTransform: 'uppercase' },
	row: { flexDirection: 'row', paddingVertical: 7, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border },
	colDescription: { flex: 1, paddingRight: 12 },
	colQty: { width: 52, textAlign: 'right' },
	colUnit: { width: 50, paddingLeft: 10 },
	colPrice: { width: 76, textAlign: 'right' },
	colAmount: { width: 82, textAlign: 'right' },

	totalsWrap: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 },
	totals: { width: 240 },
	totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3, paddingHorizontal: 8 },
	totalLabel: { color: COLORS.muted },
	grandTotal: { borderTopWidth: 1, borderTopColor: COLORS.border, marginTop: 4, paddingTop: 7 },
	grandTotalText: { fontFamily: 'Helvetica-Bold', fontSize: 11 },
	balanceDue: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		backgroundColor: COLORS.accent,
		color: '#ffffff',
		paddingVertical: 8,
		paddingHorizontal: 8,
		marginTop: 8,
		borderRadius: 3,
	},
	balanceText: { fontFamily: 'Helvetica-Bold', fontSize: 11.5 },

	notes: { marginTop: 22, flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
	noteBlock: { flexGrow: 1, flexBasis: 220 },

	thankYou: { marginTop: 24, textAlign: 'center', fontSize: 10, color: COLORS.muted },
});

/** Labels that are obvious from the value itself; for these, only the value is printed. */
const SELF_EXPLANATORY = /^(owner|name|contact|contact person|billing contact|phone|cell|mobile|tel|telephone|email|e-mail|address|street|website|web|site)$/i;

const hasText = (value: string) => value.trim() !== '';
const filled = (fields: Field[]) => fields.filter((field) => hasText(field.value));
const formatDate = (isoDate: string) => (isoDate ? dayjs(isoDate).format('MMM D, YYYY') : '');
const quantityFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
// En dash: the built-in PDF font has no true minus sign, and a hyphen looks cramped next to $
const negative = (cents: number) => `\u2013${formatMoney(cents)}`;

/** One line per field. The label is inline (not a column), so long values wrap naturally under it. */
const FieldLines = ({ fields }: { fields: Field[] }) => (
	<>
		{fields.map((field) => (
			<Text key={field.id} style={styles.fieldLine}>
				{SELF_EXPLANATORY.test(field.label.trim()) || !hasText(field.label) ? null : <Text style={styles.inlineLabel}>{`${field.label}  `}</Text>}
				{field.value}
			</Text>
		))}
	</>
);

/** First filled-in field is the headline (e.g. company or job name); the rest follow as lines. */
const Party = ({ title, fields }: { title: string; fields: Field[] }) => {
	const [headline, ...rest] = filled(fields);
	if (!headline) return <View style={styles.party} />;
	return (
		<View style={styles.party} wrap={false}>
			<Text style={styles.sectionLabel}>{title}</Text>
			<Text style={styles.partyName}>{headline.value}</Text>
			<FieldLines fields={rest} />
		</View>
	);
};

const TotalRow = ({ label, value }: { label: string; value: string }) => (
	<View style={styles.totalRow}>
		<Text style={styles.totalLabel}>{label}</Text>
		<Text>{value}</Text>
	</View>
);

const NoteBlock = ({ title, text }: { title: string; text: string }) =>
	hasText(text) ? (
		<View style={styles.noteBlock}>
			<Text style={styles.sectionLabel}>{title}</Text>
			<Text style={styles.noteText}>{text.trim()}</Text>
		</View>
	) : null;

const InvoicePdf = ({ invoice, profile, business, options }: InvoicePdfProps) => {
	const totals = computeInvoiceTotals(invoice, options);
	const isItemized = invoice.pricingMode === 'itemized';
	const lineItems = invoice.lineItems.filter((item) => hasText(item.description) || item.unitPrice > 0);
	const paymentInstructions = profile?.defaults.paymentInstructions ?? '';
	const thankYouNote = profile?.defaults.thankYouNote ?? '';
	const businessName = profile?.name.trim() ?? '';
	const documentTitle = [businessName, 'Invoice', invoice.number].filter(Boolean).join(' – ');
	const hasParties = filled(invoice.billTo).length > 0 || filled(invoice.project).length > 0;
	const hasNotes = [invoice.terms, paymentInstructions, invoice.notes].some(hasText);
	// Skip columns and lines that would only print blanks or zeros
	const showUnit = isItemized && options.showUnit && lineItems.some((item) => hasText(item.unit));
	const showTax = options.showTax && invoice.taxRate > 0;

	return (
		<Document title={documentTitle} author={businessName} creator="Ever's Invoice" producer="Ever's Invoice">
			<Page size="LETTER" style={styles.page}>
				{/* Fixed elements repeat on every page; declared first so they render reliably */}
				<View style={styles.footer} fixed>
					<Text style={styles.footerText}>{[businessName, invoice.number].filter(Boolean).join(' · ')}</Text>
					<Text style={styles.footerText} render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
				</View>

				<View>
					<View style={styles.header}>
						<View style={styles.business}>
							{profile?.logo ? <Image src={profile.logo} style={styles.logo} /> : null}
							{businessName !== '' && <Text style={styles.businessName}>{businessName}</Text>}
							{profile?.tagline ? <Text style={styles.tagline}>{profile.tagline}</Text> : null}
							{filled(business).length > 0 && (
								<View style={styles.businessFields}>
									<FieldLines fields={filled(business)} />
								</View>
							)}
						</View>

						<View style={styles.titleBlock}>
							<Text style={styles.title}>INVOICE</Text>
							<View style={styles.meta}>
								<View style={styles.metaRow}>
									<Text style={styles.metaLabel}>Invoice #</Text>
									<Text style={styles.metaValue}>{invoice.number}</Text>
								</View>
								<View style={styles.metaRow}>
									<Text style={styles.metaLabel}>Date</Text>
									<Text style={styles.metaValue}>{formatDate(invoice.issueDate)}</Text>
								</View>
							</View>
							<View style={styles.amountDue}>
								<Text style={styles.amountDueLabel}>Amount due</Text>
								<Text style={styles.amountDueValue}>{formatMoney(totals.balanceDue)}</Text>
								{invoice.dueDate ? <Text style={styles.amountDueDate}>Due {formatDate(invoice.dueDate)}</Text> : null}
							</View>
						</View>
					</View>

					<View style={styles.rule} />

					{hasParties && (
						<View style={styles.parties}>
							<Party title="Bill to" fields={invoice.billTo} />
							<Party title="Project" fields={invoice.project} />
						</View>
					)}

					<View style={styles.table}>
						<View style={styles.tableHeader} wrap={false}>
							<Text style={[styles.th, styles.colDescription]}>Description</Text>
							{isItemized && <Text style={[styles.th, styles.colQty]}>Qty</Text>}
							{showUnit && <Text style={[styles.th, styles.colUnit]}>Unit</Text>}
							{isItemized && <Text style={[styles.th, styles.colPrice]}>Unit price</Text>}
							{isItemized && <Text style={[styles.th, styles.colAmount]}>Amount</Text>}
						</View>
						{lineItems.map((item) => (
							<View key={item.id} style={styles.row} wrap={false}>
								<Text style={styles.colDescription}>{item.description}</Text>
								{isItemized && <Text style={styles.colQty}>{quantityFormat.format(item.quantity)}</Text>}
								{showUnit && <Text style={styles.colUnit}>{item.unit}</Text>}
								{isItemized && <Text style={styles.colPrice}>{formatMoney(item.unitPrice)}</Text>}
								{isItemized && <Text style={styles.colAmount}>{formatMoney(lineTotal(item))}</Text>}
							</View>
						))}
					</View>

					{/* Totals never split across pages */}
					<View style={styles.totalsWrap} wrap={false}>
						<View style={styles.totals}>
							<TotalRow label="Subtotal" value={formatMoney(totals.subtotal)} />
							{showTax && <TotalRow label={`Sales tax (${invoice.taxRate}%)`} value={formatMoney(totals.tax)} />}
							{totals.otherCharges > 0 && <TotalRow label="Other charges" value={formatMoney(totals.otherCharges)} />}
							<View style={[styles.totalRow, styles.grandTotal]}>
								<Text style={styles.grandTotalText}>Total</Text>
								<Text style={styles.grandTotalText}>{formatMoney(totals.total)}</Text>
							</View>
							{options.showDeposit &&
								invoice.payments.map((payment) => <TotalRow key={payment.id} label={payment.label || 'Payment received'} value={negative(payment.amount)} />)}
							<View style={styles.balanceDue}>
								<Text style={styles.balanceText}>Balance due</Text>
								<Text style={styles.balanceText}>{formatMoney(totals.balanceDue)}</Text>
							</View>
						</View>
					</View>

					{/* Full width below the totals, so long notes can flow onto the next page */}
					{hasNotes && (
						<View style={styles.notes}>
							<NoteBlock title="Payment terms" text={invoice.terms} />
							<NoteBlock title="How to pay" text={paymentInstructions} />
							<NoteBlock title="Notes" text={invoice.notes} />
						</View>
					)}

					{hasText(thankYouNote) && (
						<Text style={styles.thankYou} wrap={false}>
							{thankYouNote}
						</Text>
					)}
				</View>
			</Page>
		</Document>
	);
};

export default InvoicePdf;
