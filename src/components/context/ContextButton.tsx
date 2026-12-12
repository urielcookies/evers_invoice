import { useState } from 'react';
import { ActionIcon, Button, Divider, FileButton, Group, Image, Modal, Paper, Stack, Switch, Tabs, Text, TextInput } from '@mantine/core';
import {
	contextRepo,
	createEmptyProfile,
	createField,
	profileRepo,
	StorageFullError,
	useContextSettings,
	useProfile,
	type Context,
	type Field,
	type FieldDefinition,
} from '../../lib/db';
import { resizeLogo } from '../../lib/image';
import AppProvider from '../app/AppProvider';
import { useIsMobile } from '../app/useIsMobile';

type Row = Field | FieldDefinition;
type ListSection = 'business' | 'billTo' | 'project';

const ArrowIcon = ({ direction }: { direction: 'up' | 'down' }) => (
	<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		{direction === 'up' ? <path d="m18 15-6-6-6 6" /> : <path d="m6 9 6 6 6-6" />}
	</svg>
);

const TrashIcon = () => (
	<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
	</svg>
);

const hasValue = (row: Row): row is Field => 'value' in row;
const isBlank = (row: Row) => row.label.trim() === '' && (!hasValue(row) || row.value.trim() === '');

const moveItem = <T,>(items: T[], from: number, to: number): T[] => {
	const next = [...items];
	const [item] = next.splice(from, 1);
	if (item !== undefined) next.splice(to, 0, item);
	return next;
};

/** Drops empty rows and trims text before saving. */
const cleanRows = <T extends Row>(rows: T[]): T[] =>
	rows
		.filter((row) => !isBlank(row))
		.map((row) => (hasValue(row) ? { ...row, label: row.label.trim(), value: row.value.trim() } : { ...row, label: row.label.trim() }));

interface FieldListEditorProps<T extends Row> {
	description: string;
	rows: T[];
	withValues: boolean;
	showErrors: boolean;
	labelPlaceholder: string;
	onChange: (rows: T[]) => void;
	onAdd: () => void;
}

const FieldListEditor = <T extends Row>({ description, rows, withValues, showErrors, labelPlaceholder, onChange, onAdd }: FieldListEditorProps<T>) => {
	const isMobile = useIsMobile();
	const iconSize = isMobile ? 'xl' : 'md';

	const updateRow = (id: string, patch: Partial<Field>) => {
		onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
	};

	return (
		<Stack gap="sm">
			<Text size="sm" c="dimmed">
				{description}
			</Text>

			{rows.length === 0 && (
				<Text size="sm" c="dimmed" ta="center" py="md">
					No fields yet.
				</Text>
			)}

			{rows.map((row, index) => {
				const nameInput = (
					<TextInput
						aria-label="Field name"
						placeholder={labelPlaceholder}
						value={row.label}
						onChange={(event) => updateRow(row.id, { label: event.currentTarget.value })}
						error={showErrors && row.label.trim() === '' && !isBlank(row) ? 'Add a field name' : undefined}
						style={isMobile ? undefined : { flex: 2 }}
					/>
				);
				const valueInput =
					withValues && hasValue(row) ? (
						<TextInput
							aria-label="Value"
							placeholder="Value"
							value={row.value}
							onChange={(event) => updateRow(row.id, { value: event.currentTarget.value })}
							style={isMobile ? undefined : { flex: 3 }}
						/>
					) : null;
				const actions = (
					<Group gap={2} wrap="nowrap" pt={isMobile ? 0 : 4} justify={isMobile ? 'flex-end' : undefined}>
						<ActionIcon variant="subtle" color="gray" size={iconSize} aria-label="Move up" disabled={index === 0} onClick={() => onChange(moveItem(rows, index, index - 1))}>
							<ArrowIcon direction="up" />
						</ActionIcon>
						<ActionIcon variant="subtle" color="gray" size={iconSize} aria-label="Move down" disabled={index === rows.length - 1} onClick={() => onChange(moveItem(rows, index, index + 1))}>
							<ArrowIcon direction="down" />
						</ActionIcon>
						<ActionIcon variant="subtle" color="red" size={iconSize} aria-label="Remove field" onClick={() => onChange(rows.filter((item) => item.id !== row.id))}>
							<TrashIcon />
						</ActionIcon>
					</Group>
				);

				// Phones: each field is a small card with the inputs stacked full width
				return isMobile ? (
					<Paper key={row.id} withBorder p="sm" radius="md">
						<Stack gap="xs">
							{nameInput}
							{valueInput}
							{actions}
						</Stack>
					</Paper>
				) : (
					<Group key={row.id} gap="xs" align="flex-start" wrap="nowrap">
						{nameInput}
						{valueInput}
						{actions}
					</Group>
				);
			})}

			<Button variant="default" onClick={onAdd} style={{ alignSelf: 'flex-start' }}>
				+ Add field
			</Button>
		</Stack>
	);
};

interface BrandingDraft {
	name: string;
	tagline: string;
	logo: string;
}

export const ContextDialog = ({ fullWidth = false }: { fullWidth?: boolean }) => {
	const isMobile = useIsMobile();
	const savedContext = useContextSettings();
	const savedProfile = useProfile();
	const [isOpen, setIsOpen] = useState(false);
	const [draft, setDraft] = useState<Context>(savedContext);
	const [branding, setBranding] = useState<BrandingDraft>({ name: '', tagline: '', logo: '' });
	const [logoError, setLogoError] = useState('');
	const [activeTab, setActiveTab] = useState<string | null>('business');
	const [showErrors, setShowErrors] = useState(false);
	const [saveError, setSaveError] = useState('');

	const open = () => {
		setDraft(savedContext);
		setBranding({ name: savedProfile?.name ?? '', tagline: savedProfile?.tagline ?? '', logo: savedProfile?.logo ?? '' });
		setLogoError('');
		setActiveTab('business');
		setShowErrors(false);
		setSaveError('');
		setIsOpen(true);
	};

	const setSection = <K extends ListSection>(section: K, rows: Context[K]) => {
		setDraft((current) => ({ ...current, [section]: rows }));
	};

	const setOption = (option: keyof Context['options'], checked: boolean) => {
		setDraft((current) => ({ ...current, options: { ...current.options, [option]: checked } }));
	};

	// Temporary testing helpers — they only change the popup; nothing is stored until Save
	const fillSample = () => {
		setBranding((current) => ({ ...current, name: 'Desert Finishes Co.', tagline: 'Stucco • Plaster • Exterior finishes' }));
		setDraft((current) => ({
			...current,
			business: [
				createField({ label: 'Owner', value: 'Maria Lopez' }),
				createField({ label: 'Phone', value: '(505) 555-0142' }),
				createField({ label: 'Email', value: 'maria@desertfinishes.example' }),
				createField({ label: 'Address', value: '1200 Sunset Mesa Dr, Albuquerque, NM 87120' }),
				createField({ label: 'License #', value: 'NM-GB98-123456' }),
			],
			options: { showUnit: true, showTax: true, showDeposit: true },
		}));
		setShowErrors(false);
	};

	const clearData = () => {
		setBranding({ name: '', tagline: '', logo: '' });
		setDraft((current) => ({ ...current, business: [], options: { showUnit: true, showTax: true, showDeposit: true } }));
		setShowErrors(false);
		setLogoError('');
	};

	const handleLogo = async (file: File | null) => {
		if (!file) return;
		setLogoError('');
		try {
			const logo = await resizeLogo(file);
			setBranding((current) => ({ ...current, logo }));
		} catch (error) {
			setLogoError(error instanceof Error ? error.message : 'This file could not be used as a logo.');
		}
	};

	const save = async () => {
		const cleaned: Context = {
			business: cleanRows(draft.business),
			billTo: cleanRows(draft.billTo),
			project: cleanRows(draft.project),
			options: draft.options,
		};

		// Only business rows can have a value without a name; definition rows are just names
		const missingName = cleaned.business.find((field) => field.label === '');
		if (missingName) {
			setShowErrors(true);
			setActiveTab('business');
			return;
		}

		try {
			await contextRepo.save(cleaned);
			await profileRepo.save({
				...(savedProfile ?? createEmptyProfile()),
				name: branding.name.trim(),
				tagline: branding.tagline.trim(),
				logo: branding.logo,
			});
			setIsOpen(false);
		} catch (error) {
			setSaveError(error instanceof StorageFullError ? error.message : 'Something went wrong while saving. Please try again.');
		}
	};

	return (
		<>
			{/* Full width only on phones, where it's the first thing to tap */}
			<Button onClick={open} variant="light" fullWidth={fullWidth && isMobile} size={fullWidth && isMobile ? 'lg' : 'sm'} style={{ alignSelf: 'flex-start' }}>
				Business context
			</Button>

			<Modal opened={isOpen} onClose={() => setIsOpen(false)} title="Business context" size="lg" centered fullScreen={isMobile}>
				<Stack gap="md">
					<Group justify="flex-end" gap="xs">
						<Text size="xs" c="dimmed" mr="auto">
							Temporary buttons for testing
						</Text>
						<Button variant="subtle" color="gray" size="xs" onClick={fillSample}>
							Fill with sample data
						</Button>
						<Button variant="subtle" color="gray" size="xs" onClick={clearData}>
							Clear data
						</Button>
					</Group>

					<Tabs value={activeTab} onChange={setActiveTab}>
						<Tabs.List mb="md">
							<Tabs.Tab value="business">Business</Tabs.Tab>
							<Tabs.Tab value="options">Options</Tabs.Tab>
						</Tabs.List>

						<Tabs.Panel value="business">
							<Stack gap="sm" mb="lg">
								<TextInput
									label="Business name"
									description="The big heading at the top of every document"
									placeholder="e.g. Desert Finishes Co."
									value={branding.name}
									onChange={(event) => setBranding({ ...branding, name: event.currentTarget.value })}
								/>
								<TextInput
									label="Tagline (optional)"
									placeholder="e.g. Stucco • Plaster • Exterior finishes"
									value={branding.tagline}
									onChange={(event) => setBranding({ ...branding, tagline: event.currentTarget.value })}
								/>
								<div>
									<Text size="sm" fw={500} mb={4}>
										Logo (optional)
									</Text>
									<Group gap="sm">
										{branding.logo !== '' && <Image src={branding.logo} alt="Logo preview" h={40} w="auto" fit="contain" />}
										<FileButton onChange={handleLogo} accept="image/png,image/jpeg,image/webp,image/svg+xml">
											{(props) => (
												<Button {...props} variant="default" size="xs">
													{branding.logo === '' ? 'Upload logo' : 'Replace'}
												</Button>
											)}
										</FileButton>
										{branding.logo !== '' && (
											<Button variant="subtle" color="red" size="xs" onClick={() => setBranding({ ...branding, logo: '' })}>
												Remove
											</Button>
										)}
									</Group>
									{logoError !== '' && (
										<Text size="xs" c="red" mt={4}>
											{logoError}
										</Text>
									)}
								</div>
							</Stack>
							<Divider label="Details" labelPosition="left" mb="sm" />
							<FieldListEditor
								description="Your business details — filled in once and printed on every document, in this order."
								rows={draft.business}
								withValues
								showErrors={showErrors}
								labelPlaceholder="Field name, e.g. Phone"
								onChange={(rows) => setSection('business', rows)}
								onAdd={() => setSection('business', [...draft.business, createField()])}
							/>
						</Tabs.Panel>

						<Tabs.Panel value="options">
							<Stack gap="md">
								<Text size="sm" c="dimmed">
									Line items, quantity, unit price and totals are always included. These parts can be turned off:
								</Text>
								<Switch
									label="Unit column"
									description="e.g. sq ft, hours, each"
									checked={draft.options.showUnit}
									onChange={(event) => setOption('showUnit', event.currentTarget.checked)}
								/>
								<Switch
									label="Sales tax"
									description="Adds a tax line calculated from the tax rate"
									checked={draft.options.showTax}
									onChange={(event) => setOption('showTax', event.currentTarget.checked)}
								/>
								<Switch
									label="Deposit / payments received"
									description="Shows deposits and the remaining balance due"
									checked={draft.options.showDeposit}
									onChange={(event) => setOption('showDeposit', event.currentTarget.checked)}
								/>
							</Stack>
						</Tabs.Panel>
					</Tabs>

					{saveError !== '' && (
						<Text size="sm" c="red">
							{saveError}
						</Text>
					)}

					<Group justify="flex-end" gap="sm">
						<Button variant="subtle" color="gray" onClick={() => setIsOpen(false)}>
							Cancel
						</Button>
						<Button onClick={save}>Save</Button>
					</Group>
				</Stack>
			</Modal>
		</>
	);
};

const ContextButton = () => (
	<AppProvider>
		<ContextDialog />
	</AppProvider>
);

export default ContextButton;
