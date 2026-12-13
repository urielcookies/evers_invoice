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
	withStandardHeadlines,
} from '../../lib/invoiceForm';
import { renderInvoicePdf } from '../../lib/pdf';
import { businessFromContext, toPdfProfile, type SharedBusiness } from '../../lib/share';
import { createSampleInvoice } from '../../lib/sampleInvoice';
import { computeInvoiceTotals, formatMoney } from '../../lib/totals';
import { useT } from '../../i18n/useT';
import { useAnimatedNumber } from '../app/useAnimatedNumber';
import { useIsMobile } from '../app/useIsMobile';
import FieldValuesEditor from './FieldValuesEditor';
import { CheckIcon, DotsIcon, ShareIcon } from './icons';
import InvoicePreview from './InvoicePreview';
import LineItemsEditor from './LineItemsEditor';
import NumberField from './NumberField';
import SampleDataDialog from './SampleDataDialog';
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
	const { t } = useT();
	const [initialDraft] = useState(loadDraft);
	const [values, setValues] = useState<InvoiceFormValues>(() => initialDraft?.values ?? createBlankInvoiceForm(profile));
	const [savedId, setSavedId] = useState<string | null>(initialDraft?.savedId ?? null);
	const [businessOverride, setBusinessOverride] = useState<SharedBusiness | null>(initialDraft?.businessOverride ?? null);

	const [formError, setFormError] = useState('');
	const [problem, setProblem] = useState<FormProblem | null>(null);
	const detailsRef = useRef<HTMLDivElement>(null);
	const lineItemsRef = useRef<HTMLDivElement>(null);
	// After a problem is pointed out, the buttons wait until that field is touched
	const isBlocked = problem !== null;
	const problemFor = (field: FormProblem['field']) => (problem?.field === field ? t.problems[field] : undefined);
	const [status, setStatus] = useState('');
	const [isDownloading, setIsDownloading] = useState(false);
	const [isPreviewOpen, setIsPreviewOpen] = useState(false);
	const [previewBlob, setPreviewBlob] = useState<Blob | null>(null);
	const [previewError, setPreviewError] = useState('');
	const [isConfirmingNew, setIsConfirmingNew] = useState(false);
	const [isShareOpen, setIsShareOpen] = useState(false);
	const [isSampleDataOpen, setIsSampleDataOpen] = useState(false);
	const [justSaved, setJustSaved] = useState(false);

	// Keep a draft so a refresh or closed tab doesn't lose work
	const persistDraft = useDebouncedCallback((draft: InvoiceDraft) => saveDraft(draft), 300);
	useEffect(() => {
		persistDraft({ values, savedId, businessOverride });
	}, [values, savedId, businessOverride, persistDraft]);

	// Save immediately when the page goes away (closing, or the reload after an app update), not after the delay
	const latestDraft = useRef<InvoiceDraft>({ values, savedId, businessOverride });
	latestDraft.current = { values, savedId, businessOverride };
	useEffect(() => {
		const saveNow = () => saveDraft(latestDraft.current);
		window.addEventListener('pagehide', saveNow);
		return () => window.removeEventListener('pagehide', saveNow);
	}, []);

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
	const shownTotal = useAnimatedNumber(totals.total);
	const shownBalance = useAnimatedNumber(totals.balanceDue);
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
		setFormError(found ? t.problems[found.field] : '');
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

		setIsPreviewOpen(true);
		setPreviewBlob(null);
		setPreviewError('');
		try {
			setPreviewBlob(await renderInvoicePdf(pdfProps()));
		} catch {
			setPreviewError(t.common.pdfFailed);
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
			setStatus(t.form.savedAs(saved.number));
			setJustSaved(true);
			setTimeout(() => setJustSaved(false), 2000);
		} catch (error) {
			setFormError(error instanceof StorageFullError ? t.common.storageFull : t.common.saveFailed);
		} finally {
			setIsDownloading(false);
		}
	};

	const openShare = () => {
		if (checkReady()) setIsShareOpen(true);
	};

	const importShared = (shared: InvoiceFormValues, override: SharedBusiness | null) => {
		setValues(withStandardHeadlines(shared));
		setSavedId(null);
		setBusinessOverride(override);
		setFormError('');
		setProblem(null);
		setStatus(t.form.sharedOpened);
	};

	const startNewInvoice = () => {
		clearDraft();
		setValues(createBlankInvoiceForm(profile));
		setSavedId(null);
		setBusinessOverride(null);
		setFormError('');
		setProblem(null);
		setStatus('');
		setIsConfirmingNew(false);
	};

	const fillSample = () => {
		const sample = fromPrintableInvoice(createSampleInvoice(profile));
		setValues((current) => ({ ...sample, number: current.number, issueDate: current.issueDate, dueDate: current.dueDate }));
		setFormError('');
		setProblem(null);
	};

	/** Empties what was typed; keeps the invoice #, dates and field names. */
	const clearData = () => {
		const blank = createBlankInvoiceForm(profile);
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
		setProblem(null);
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
						{t.form.title}
					</Title>
					{savedId && (
						<Badge variant="light" color="teal" className="ei-pop-in">
							{t.form.saved}
						</Badge>
					)}
				</Group>
				<Group gap="xs">
					<Button variant="default" size={isMobile ? 'sm' : 'xs'} onClick={() => setIsConfirmingNew(true)}>
						{t.form.newInvoice}
					</Button>
					<Menu position="bottom-end" shadow="md">
						<Menu.Target>
							<ActionIcon variant="subtle" color="gray" size={isMobile ? 'xl' : 'lg'} aria-label={t.form.moreOptions}>
								<DotsIcon />
							</ActionIcon>
						</Menu.Target>
						<Menu.Dropdown>
							<Menu.Label>{t.common.testingMenuLabel}</Menu.Label>
							<Menu.Item onClick={() => setIsSampleDataOpen(true)}>{t.sampleData.menuItem}</Menu.Item>
						</Menu.Dropdown>
					</Menu>
				</Group>
			</Group>

			{businessOverride && (
				<Alert variant="light" color="blue" radius="md">
					<Group justify="space-between" gap="sm">
						<Text size="sm">{t.form.overrideNotice(businessOverride.name || t.form.overrideSender)}</Text>
						<Button variant="subtle" size="xs" onClick={() => setBusinessOverride(null)}>
							{t.form.useMine}
						</Button>
					</Group>
				</Alert>
			)}

			<Section title={t.form.invoiceDetails} ref={detailsRef}>
				<SimpleGrid cols={{ base: 1, sm: 3 }}>
					<TextInput
						label={t.form.invoiceNumber}
						data-field="number"
						error={problemFor('number')}
						value={values.number}
						onChange={(event) => set('number', event.currentTarget.value)}
					/>
					<DateInput
						label={t.form.invoiceDate}
						data-field="issueDate"
						error={problemFor('issueDate')}
						valueFormat={t.dateFormat}
						value={values.issueDate || null}
						onChange={(value) => set('issueDate', value ?? '')}
					/>
					<DateInput
						label={t.form.dueDate}
						clearable
						valueFormat={t.dateFormat}
						value={values.dueDate || null}
						onChange={(value) => set('dueDate', value ?? '')}
					/>
				</SimpleGrid>
			</Section>

			<SimpleGrid cols={{ base: 1, md: 2 }}>
				<Section title={t.form.billTo}>
					<FieldValuesEditor fields={values.billTo} onChange={(fields) => set('billTo', fields)} />
				</Section>
				<Section title={t.form.project}>
					<FieldValuesEditor fields={values.project} onChange={(fields) => set('project', fields)} />
				</Section>
			</SimpleGrid>

			<Section title={t.form.lineItems} ref={lineItemsRef}>
				<LineItemsEditor items={values.lineItems} showUnit={options.showUnit} error={problemFor('lineItems')} onChange={(items) => set('lineItems', items)} />
			</Section>

			<SimpleGrid cols={{ base: 1, md: 2 }}>
				<Section title={t.form.termsAndNotes}>
					<Stack gap="sm">
						<Textarea label={t.form.paymentTerms} autosize minRows={3} resize="vertical" value={values.terms} onChange={(event) => set('terms', event.currentTarget.value)} />
						<Textarea label={t.form.notes} placeholder={t.form.notesPlaceholder} autosize minRows={3} resize="vertical" value={values.notes} onChange={(event) => set('notes', event.currentTarget.value)} />
					</Stack>
				</Section>

				<Section title={t.form.totals}>
					<Stack gap="sm">
						{(options.showTax || options.showDeposit) && (
							<SimpleGrid cols={2}>
								{options.showTax && (
									<NumberField
										label={t.form.taxRate}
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
										label={t.form.depositReceived}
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
						<SummaryRow label={t.form.subtotal} value={formatMoney(totals.subtotal)} />
						{options.showTax && <SummaryRow label={t.form.salesTax(values.taxRate)} value={formatMoney(totals.tax)} />}
						<SummaryRow label={t.form.total} value={formatMoney(shownTotal)} strong />
						{options.showDeposit && totals.paid > 0 && <SummaryRow label={t.form.depositReceived} value={`-${formatMoney(totals.paid)}`} />}
						<Paper bg="var(--mantine-primary-color-filled)" c="white" p="sm" radius="sm">
							<Group justify="space-between">
								<Text fw={700}>{t.form.balanceDue}</Text>
								<Text fw={700}>{formatMoney(shownBalance)}</Text>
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
									{t.form.balanceDue}
								</Text>
								<Text fw={700} size="lg">
									{formatMoney(shownBalance)}
								</Text>
							</Box>
							<Group gap="xs" wrap="nowrap">
								<ActionIcon variant="default" size={42} aria-label={t.form.share} onClick={openShare} disabled={isBlocked}>
									<ShareIcon />
								</ActionIcon>
								<Button variant="default" h={42} px="sm" onClick={openPreview} disabled={isBlocked}>
									{t.form.preview}
								</Button>
								<Button h={42} px="sm" onClick={download} disabled={isBlocked} loading={isDownloading} color={justSaved ? 'teal' : undefined} leftSection={justSaved ? <CheckIcon /> : undefined}>
									{justSaved ? t.form.saved : t.form.download}
								</Button>
							</Group>
						</Group>
					</Paper>
				</>
			) : (
				<Group justify="space-between" align="center" gap="lg" wrap="nowrap">
					<Box style={{ flex: 1, minWidth: 0 }}>{messages}</Box>
					<Group gap="sm" wrap="nowrap" style={{ flexShrink: 0 }}>
						<Button variant="default" onClick={openShare} disabled={isBlocked}>
							{t.form.share}
						</Button>
						<Button variant="default" onClick={openPreview} disabled={isBlocked}>
							{t.form.preview}
						</Button>
						<Button onClick={download} disabled={isBlocked} loading={isDownloading} color={justSaved ? 'teal' : undefined} leftSection={justSaved ? <CheckIcon /> : undefined}>
							{justSaved ? t.form.saved : t.form.downloadPdf}
						</Button>
					</Group>
				</Group>
			)}

			<InvoicePreview
				opened={isPreviewOpen}
				blob={previewBlob}
				fileName={invoiceFileName(values.number, values.billTo)}
				error={previewError}
				isDownloading={isDownloading}
				onClose={() => setIsPreviewOpen(false)}
				onDownload={async () => {
					await download();
					setIsPreviewOpen(false);
				}}
			/>

			<SampleDataDialog opened={isSampleDataOpen} onClose={() => setIsSampleDataOpen(false)} onFillInvoice={fillSample} onClearInvoice={clearData} />

			<ShareDialog opened={isShareOpen} values={values} business={business} onClose={() => setIsShareOpen(false)} />

			<SharedInvoiceImport
				existingDraft={initialDraft}
				onImport={importShared}
				onInvalidLink={() => setFormError(t.form.invalidLink)}
			/>

			<Modal opened={isConfirmingNew} onClose={() => setIsConfirmingNew(false)} title={t.form.newTitle} centered>
				<Stack gap="md">
					<Text size="sm">
						{savedId ? t.form.newSaved : t.form.newUnsaved}
					</Text>
					<Group justify="flex-end" gap="sm">
						<Button variant="subtle" color="gray" onClick={() => setIsConfirmingNew(false)}>
							{t.common.cancel}
						</Button>
						<Button color={savedId ? undefined : 'red'} onClick={startNewInvoice}>
							{t.form.clearForm}
						</Button>
					</Group>
				</Stack>
			</Modal>
		</Stack>
	);
};

export default InvoiceForm;
