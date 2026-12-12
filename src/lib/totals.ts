import { sumBy } from 'lodash-es';
import type { ContextOptions, Estimate, Invoice, LineItem } from './db';

/** All amounts are integer cents. */
export interface InvoiceTotals {
	subtotal: number;
	tax: number;
	otherCharges: number;
	total: number;
	paid: number;
	balanceDue: number;
}

export interface EstimateTotals {
	total: number;
	deposit: number;
	remaining: number;
}

type PricedDocument = Pick<Invoice, 'pricingMode' | 'lineItems' | 'lumpSumTotal'>;

/** Quantity can have decimals (e.g. 1250.5 sq ft), so round once to whole cents. */
export const lineTotal = (item: LineItem): number => Math.round(item.quantity * item.unitPrice);

const subtotalOf = (document: PricedDocument): number =>
	document.pricingMode === 'lumpSum' ? document.lumpSumTotal : sumBy(document.lineItems, lineTotal);

export const computeInvoiceTotals = (
	invoice: PricedDocument & Pick<Invoice, 'taxRate' | 'otherCharges' | 'payments'>,
	options: ContextOptions,
): InvoiceTotals => {
	const subtotal = subtotalOf(invoice);
	const tax = options.showTax ? Math.round((subtotal * invoice.taxRate) / 100) : 0;
	const total = subtotal + tax + invoice.otherCharges;
	const paid = options.showDeposit ? sumBy(invoice.payments, 'amount') : 0;
	return { subtotal, tax, otherCharges: invoice.otherCharges, total, paid, balanceDue: total - paid };
};

/** The remaining balance is total minus deposit, so the two always add up exactly. */
export const computeEstimateTotals = (estimate: PricedDocument & Pick<Estimate, 'depositPercent'>): EstimateTotals => {
	const total = subtotalOf(estimate);
	const deposit = Math.round((total * estimate.depositPercent) / 100);
	return { total, deposit, remaining: total - deposit };
};

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatMoney = (cents: number): string => usd.format(cents / 100);
