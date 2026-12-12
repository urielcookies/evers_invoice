import { forwardRef, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActionIcon, Alert, Badge, Box, Button, Divider, Group, Menu, Modal, Paper, SimpleGrid, Stack, Text, Textarea, TextInput, Title } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useDebouncedCallback } from '@mantine/hooks';
import { omit } from 'lodash-es';
import { documentsRepo, getDb, peekNextNumber, StorageFullError, useContextSettings, useProfile } from '../../lib/db';
import { downloadBlob, invoiceFileName } from '../../lib/download';
import {
	clearDraft,
	createBlankInvoiceForm,
	findFormProblem,
	fromPrintableInvoice,
	loadDraft,
	saveDraft,
	toInvoiceInput,
	toPrintableInvoice,
	type FormProblem,
	type InvoiceDraft,
	type InvoiceFormValues,
} from '../../lib/invoiceForm';
import { renderInvoicePdf } from '../../lib/pdf';
import { businessFromContext, toPdfProfile, type SharedBusiness } from '../../lib/share';
import { createSampleInvoice } from '../../lib/sampleInvoice';
import { computeInvoiceTotals, formatMoney } from '../../lib/totals';
import { useIsMobile } from '../app/useIsMobile';
import FieldValuesEditor from './FieldValuesEditor';
import { DotsIcon, ShareIcon } from './icons';
import InvoicePreview from './InvoicePreview';
import LineItemsEditor from './LineItemsEditor';
import NumberField from './NumberField';
import ShareDialog from './ShareDialog';
import SharedInvoiceImport from './SharedInvoiceImport';

const Section = forwardRef<HTMLDivElement, { title: string; children: ReactNode }>(({ title, children }, ref) => (
	<Paper ref={ref} withBorder p="lg" radius="md" style={{ scrollMarginTop: 80 }}>
		<Text fw={600} mb="md">
			{title}
		</Text>
		{children}
	</Paper>
));

const SummaryRow = ({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) => (
	<Group justify="space-between">
		<Text c={strong ? undefined : 'dimmed'} fw={strong ? 700 : 400}>
			{label}
		</Text>
		<Text fw={strong ? 700 : 500}>{value}</Text>
	</Group>
);

const InvoiceForm = () => {
	const context = useContextSettings();
	const profile = useProfile();
	const isMobile = useIsMobile();
	const [initialDraft] = useState(loadDraft);
	const [values, setValues] = useState<InvoiceFormValues>(() => initialDraft?.values ?? createBlankInvoiceForm(profile, context));
	const [savedId, setSavedId] = useState<string | null>(initialDraft?.savedId ?? null);
	const [businessOverride, setBusinessOverride] = useState<SharedBusiness | null>(initialDraft?.businessOverride ?? null);

	const [formError, setFormError] = useState('');
	const [problem, setProblem] = useState<FormProblem | null>(null);
	const detailsRef = useRef<HTMLDivElement>(null);
	const lineItemsRef = useRef<HTMLDivElement>(null);
	const problemFor = (field: FormProblem['field']) => (problem?.field === field ? problem.message : undefined);
	const [status, setStatus] = useState('');
	const [isDownloading, setIsDownloading] = useState(false);
	const [isPreviewOpen, setIsPreviewOpen] = useState(false);
	const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
	const [previewError, setPreviewError] = useState('');
	const [isConfirmingNew, setIsConfirmingNew] = useState(false);
	const [isShareOpen, setIsShareOpen] = useState(false);

	// Keep a draft so a refresh or closed tab doesn't lose work
	const persistDraft = useDebouncedCallback((draft: InvoiceDraft) => saveDraft(draft), 300);
	useEffect(() => {
		persistDraft({ values, savedId, businessOverride });
	}, [values, savedId, businessOverride, persistDraft]);

	const set = <K extends keyof InvoiceFormValues>(key: K, value: InvoiceFormValues[K]) => {
		if (problem?.field === key) setProblem(null);
		setValues((current) => ({ ...current, [key]: value }));
		setFormError('');
		setStatus('');
	};

	// A shared invoice can carry the sender's business details for just this invoice
	const business = businessOverride ?? businessFromContext(profile, context);
	const options = business.options;
	const totals = computeInvoiceTotals(toPrintableInvoice(values), options);
	const pdfProps = (number = values.number) => ({
		invoice: { ...toPrintableInvoice(values), number },
		profile: toPdfProfile(business, businessOverride ? '' : (profile?.logo ?? '')),
		business: business.fields,
		options,
	});

	/** On a problem: highlight the field, scroll to it and put the cursor in it. */
	const checkReady = (): boolean => {
		const found = findFormProblem(values);
		setProblem(found);
		setFormError(found?.message ?? '');
		if (found) {
			const section = found.field === 'lineItems' ? lineItemsRef.current : detailsRef.current;
			section?.scrollIntoView({ behavior: 'smooth', block: 'start' });
			const input = found.field === 'lineItems' ? section?.querySelector('input') : section?.querySelector<HTMLInputElement>(`[data-field="${found.field}"]`);
			input?.focus({ preventScroll: true });
		}
		return found === null;
	};

	const openPreview = async () => {
		if (!checkReady()) return;

		// Phones can't show a PDF inside the page, so open it straight in the browser's PDF viewer.
		// The tab must be opened during the tap itself, or Safari blocks it as a popup.
		const tab = isMobile ? window.open('', '_blank') : null;
		if (tab) {
			try {
				const url = URL.createObjectURL(await renderInvoicePdf(pdfProps()));
				tab.location.href = url;
				setTimeout(() => URL.revokeObjectURL(url), 60_000);
			} catch {
				tab.close();
				setFormError('The PDF could not be created. Please try again.');
			}
			return;
		}

		setIsPreviewOpen(true);
		setPreviewBlob(null);
		setPreviewError('');
		try {
			setPreviewBlob(await renderInvoicePdf(pdfProps()));
		} catch {
			setPreviewError('The PDF could not be created. Please try again.');
		}
	};

	/** Saves the invoice (first time: creates it and uses up the number; after that: updates it), then downloads. */
	const download = async () => {
		if (!checkReady()) return;
		setIsDownloading(true);
		setStatus('');
		try {
			const input = toInvoiceInput(values);
			const existing = savedId ? await documentsRepo.get(savedId) : undefined;
			// Let the counter advance when the suggested number is used, so the next invoice gets a fresh one
			const isSuggestedNumber = input.number === peekNextNumber(getDb(), 'invoice', input.issueDate);
			const saved = existing
				? await documentsRepo.update(existing.id, omit(input, 'type'))
				: await documentsRepo.create(isSuggestedNumber ? omit(input, 'number') : input);

			setSavedId(saved.id);
			setValues((current) => ({ ...current, number: saved.number }));
			const blob = await renderInvoicePdf(pdfProps(saved.number));
			downloadBlob(blob, invoiceFileName(saved.number, values.billTo));
			setStatus(`Saved as ${saved.number} and downloaded.`);
		} catch (error) {
			setFormError(error instanceof StorageFullError ? error.message : 'Something went wrong while saving. Please try again.');
		} finally {
			setIsDownloading(false);
		}
	};

	const openShare = () => {
		if (checkReady()) setIsShareOpen(true);
	};

	const importShared = (shared: InvoiceFormValues, override: SharedBusiness | null) => {
		setValues(shared);
		setSavedId(null);
		setBusinessOverride(override);
		setFormError('');
		setStatus('Shared invoice opened. Make any changes, then download.');
	};

	const startNewInvoice = () => {
		clearDraft();
		setValues(createBlankInvoiceForm(profile, context));
		setSavedId(null);
		setBusinessOverride(null);
		setFormError('');
		setStatus('');
		setIsConfirmingNew(false);
	};

	const fillSample = () => {
		const sample = fromPrintableInvoice(createSampleInvoice(context, profile));
		setValues((current) => ({ ...sample, number: current.number, issueDate: current.issueDate, dueDate: current.dueDate }));
		setFormError('');
	};

	/** Empties what was typed; keeps the invoice #, dates and field names. */
	const clearData = () => {
		const blank = createBlankInvoiceForm(profile, context);
		const emptyValues = (fields: InvoiceFormValues['billTo']) => fields.map((field) => ({ ...field, value: '' }));
		setValues((current) => ({
			...blank,
			number: current.number,
			issueDate: current.issueDate,
			dueDate: current.dueDate,
			billTo: emptyValues(current.billTo),
			project: emptyValues(current.project),
		}));
		setFormError('');
		setStatus('');
	};

	const messages =
		formError !== '' ? (
			<Text size="sm" c="red">
				{formError}
			</Text>
		) : status !== '' ? (
			<Text size="sm" c="teal">
				{status}
			</Text>
		) : null;

	return (
		<Stack gap="lg">
			<Group justify="space-between" align="center">
				<Group gap="sm">
					<Title order={2} size="h3">
						Invoice
					</Title>
					{savedId && (
						<Badge variant="light" color="teal">
							Saved
						</Badge>
					)}
				</Group>
				<Group gap="xs">
					<Button variant="default" size={isMobile ? 'sm' : 'xs'} onClick={() => setIsConfirmingNew(true)}>
						New invoice
					</Button>
					<Menu position="bottom-end" shadow="md">
						<Menu.Target>
							<ActionIcon variant="subtle" color="gray" size={isMobile ? 'xl' : 'lg'} aria-label="More options">
								<DotsIcon />
							</ActionIcon>
						</Menu.Target>
						<Menu.Dropdown>
							<Menu.Label>Temporary — for testing</Menu.Label>
							<Menu.Item onClick={fillSample}>Fill with sample data</Menu.Item>
							<Menu.Item onClick={clearData}>Clear data</Menu.Item>
						</Menu.Dropdown>
					</Menu>
				</Group>
			</Group>

			{businessOverride && (
				<Alert variant="light" color="blue" radius="md">
					<Group justify="space-between" gap="sm">
						<Text size="sm">
							This invoice uses business details from <b>{businessOverride.name || 'the sender'}</b>. Your Business context isn’t changed.
						</Text>
						<Button variant="subtle" size="xs" onClick={() => setBusinessOverride(null)}>
							Use mine instead
						</Button>
					</Group>
				</Alert>
			)}

			<Section title="Invoice details" ref={detailsRef}>
				<SimpleGrid cols={{ base: 1, sm: 3 }}>
					<TextInput
						label="Invoice #"
						data-field="number"
						error={problemFor('number')}
						value={values.number}
						onChange={(event) => set('number', event.currentTarget.value)}
					/>
					<DateInput
						label="Invoice date"
						data-field="issueDate"
						error={problemFor('issueDate')}
						valueFormat="MMM D, YYYY"
						value={values.issueDate || null}
						onChange={(value) => set('issueDate', value ?? '')}
					/>
					<DateInput
						label="Due date"
						data-field="dueDate"
						error={problemFor('dueDate')}
						valueFormat="MMM D, YYYY"
						value={values.dueDate || null}
						onChange={(value) => set('dueDate', value ?? '')}
					/>
				</SimpleGrid>
			</Section>

			<SimpleGrid cols={{ base: 1, md: 2 }}>
				<Section title="Bill to">
					<FieldValuesEditor fields={values.billTo} onChange={(fields) => set('billTo', fields)} />
				</Section>
				<Section title="Project">
					<FieldValuesEditor fields={values.project} onChange={(fields) => set('project', fields)} />
				</Section>
			</SimpleGrid>

			<Section title="Line items" ref={lineItemsRef}>
				<LineItemsEditor items={values.lineItems} showUnit={options.showUnit} error={problemFor('lineItems')} onChange={(items) => set('lineItems', items)} />
			</Section>

			<SimpleGrid cols={{ base: 1, md: 2 }}>
				<Section title="Terms & notes">
					<Stack gap="sm">
						<Textarea label="Payment terms" autosize minRows={2} value={values.terms} onChange={(event) => set('terms', event.currentTarget.value)} />
						<Textarea label="Notes" placeholder="Anything else the client should know" autosize minRows={2} value={values.notes} onChange={(event) => set('notes', event.currentTarget.value)} />
					</Stack>
				</Section>

				<Section title="Totals">
					<Stack gap="sm">
						{(options.showTax || options.showDeposit) && (
							<SimpleGrid cols={2}>
								{options.showTax && (
									<NumberField
										label="Tax rate"
										suffix="%"
										min={0}
										max={100}
										decimalScale={4}
										hideControls
										value={values.taxRate}
										onNumberChange={(taxRate) => set('taxRate', taxRate)}
									/>
								)}
								{options.showDeposit && (
									<NumberField
										label="Deposit received"
										prefix="$"
										min={0}
										decimalScale={2}
										fixedDecimalScale
										thousandSeparator
										hideControls
										value={values.deposit / 100}
										onNumberChange={(dollars) => set('deposit', Math.round(dollars * 100))}
									/>
								)}
							</SimpleGrid>
						)}
						<Divider />
						<SummaryRow label="Subtotal" value={formatMoney(totals.subtotal)} />
						{options.showTax && <SummaryRow label={`Sales tax (${values.taxRate}%)`} value={formatMoney(totals.tax)} />}
						<SummaryRow label="Total" value={formatMoney(totals.total)} strong />
						{options.showDeposit && totals.paid > 0 && <SummaryRow label="Deposit received" value={`-${formatMoney(totals.paid)}`} />}
						<Paper bg="var(--mantine-primary-color-filled)" c="white" p="sm" radius="sm">
							<Group justify="space-between">
								<Text fw={700}>Balance due</Text>
								<Text fw={700}>{formatMoney(totals.balanceDue)}</Text>
							</Group>
						</Paper>
					</Stack>
				</Section>
			</SimpleGrid>

			{isMobile ? (
				<>
					{messages}
					{/* Room so the sticky bar never covers the end of the form */}
					<Box h={84} />
					<Paper
						shadow="lg"
						px="md"
						pt="sm"
						style={{
							position: 'fixed',
							left: 0,
							right: 0,
							bottom: 0,
							zIndex: 100,
							borderTop: '1px solid var(--mantine-color-default-border)',
							borderRadius: 0,
							paddingBottom: 'calc(var(--mantine-spacing-sm) + env(safe-area-inset-bottom))',
						}}
					>
						<Group justify="space-between" wrap="nowrap" gap="sm">
							<Box>
								<Text size="xs" c="dimmed">
									Balance due
								</Text>
								<Text fw={700} size="lg">
									{formatMoney(totals.balanceDue)}
								</Text>
							</Box>
							<Group gap="xs" wrap="nowrap">
								<ActionIcon variant="default" size={42} aria-label="Share" onClick={openShare}>
									<ShareIcon />
								</ActionIcon>
								<Button variant="default" h={42} px="sm" onClick={openPreview}>
									Preview
								</Button>
								<Button h={42} px="sm" onClick={download} loading={isDownloading}>
									Download
								</Button>
							</Group>
						</Group>
					</Paper>
				</>
			) : (
				<Group justify="flex-end" gap="sm">
					<Box mr="auto">{messages}</Box>
					<Button variant="default" onClick={openShare}>
						Share
					</Button>
					<Button variant="default" onClick={openPreview}>
						Preview
					</Button>
					<Button onClick={download} loading={isDownloading}>
						Download PDF
					</Button>
				</Group>
			)}

			<InvoicePreview
				opened={isPreviewOpen}
				blob={previewBlob}
				error={previewError}
				isDownloading={isDownloading}
				onClose={() => setIsPreviewOpen(false)}
				onDownload={async () => {
					await download();
					setIsPreviewOpen(false);
				}}
			/>

			<ShareDialog opened={isShareOpen} values={values} business={business} onClose={() => setIsShareOpen(false)} />

			<SharedInvoiceImport
				existingDraft={initialDraft}
				onImport={importShared}
				onInvalidLink={() => setFormError('That shared link is incomplete or damaged. Ask the sender to share it again.')}
			/>

			<Modal opened={isConfirmingNew} onClose={() => setIsConfirmingNew(false)} title="Start a new invoice?" centered>
				<Stack gap="md">
					<Text size="sm">
						{savedId
							? 'This invoice is saved. The form will be cleared for the next one.'
							: "This invoice hasn't been downloaded yet. Clearing the form will lose what you've entered."}
					</Text>
					<Group justify="flex-end" gap="sm">
						<Button variant="subtle" color="gray" onClick={() => setIsConfirmingNew(false)}>
							Cancel
						</Button>
						<Button color={savedId ? undefined : 'red'} onClick={startNewInvoice}>
							Clear form
						</Button>
					</Group>
				</Stack>
			</Modal>
		</Stack>
	);
};

export default InvoiceForm;
