import { useRef, useState } from 'react';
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
import LabelToggle from '../invoice/LabelToggle';
import AnimatedHeight from '../app/AnimatedHeight';
import AppProvider from '../app/AppProvider';
import { useT } from '../../i18n/useT';
import { useFlipAnimation } from '../app/useFlipAnimation';
import { useIsMobile } from '../app/useIsMobile';
import { useRowTransitions } from '../app/useRowTransitions';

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

const BriefcaseIcon = () => (
	<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
		<rect x="2" y="7" width="20" height="14" rx="2" />
		<path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2M2 13h20" />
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
	const { t } = useT();
	const iconSize = isMobile ? 'xl' : 'md';
	const listRef = useRef<HTMLDivElement>(null);
	useFlipAnimation(listRef, rows.map((row) => row.id).join());
	const { rowRef, removeRow } = useRowTransitions(rows, onChange);

	const updateRow = (id: string, patch: Partial<Field>) => {
		onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
	};

	return (
		<Stack gap="sm" ref={listRef}>
			<Text size="sm" c="dimmed">
				{description}
			</Text>

			{rows.length === 0 && (
				<Text size="sm" c="dimmed" ta="center" py="md">
					{t.context.noFields}
				</Text>
			)}

			{rows.map((row, index) => {
				const nameInput = (
					<TextInput
						aria-label={t.common.fieldName}
						placeholder={labelPlaceholder}
						value={row.label}
						onChange={(event) => updateRow(row.id, { label: event.currentTarget.value })}
						error={showErrors && row.label.trim() === '' && !isBlank(row) ? t.context.missingName : undefined}
						style={isMobile ? undefined : { flex: 2 }}
					/>
				);
				const valueInput =
					withValues && hasValue(row) ? (
						<TextInput
							aria-label={t.common.value}
							placeholder={t.common.value}
							value={row.value}
							onChange={(event) => updateRow(row.id, { value: event.currentTarget.value })}
							style={isMobile ? undefined : { flex: 3 }}
						/>
					) : null;
				const actions = (
					<Group gap={2} wrap="nowrap" pt={isMobile ? 0 : 4} justify={isMobile ? 'flex-end' : undefined} align="center">
						{withValues && hasValue(row) && <LabelToggle field={row} onChange={(patch) => updateRow(row.id, patch)} />}
						<ActionIcon variant="subtle" color="gray" size={iconSize} aria-label={t.common.moveUp} disabled={index === 0} onClick={() => onChange(moveItem(rows, index, index - 1))}>
							<ArrowIcon direction="up" />
						</ActionIcon>
						<ActionIcon variant="subtle" color="gray" size={iconSize} aria-label={t.common.moveDown} disabled={index === rows.length - 1} onClick={() => onChange(moveItem(rows, index, index + 1))}>
							<ArrowIcon direction="down" />
						</ActionIcon>
						<ActionIcon variant="subtle" color="red" size={iconSize} aria-label={t.common.removeField} onClick={() => removeRow(row.id)}>
							<TrashIcon />
						</ActionIcon>
					</Group>
				);

				// Phones: each field is a small card with the inputs stacked full width
				return isMobile ? (
					<Paper key={row.id} withBorder p="sm" radius="md" data-flip-id={row.id} ref={rowRef(row.id)}>
						<Stack gap="xs">
							{nameInput}
							{valueInput}
							{actions}
						</Stack>
					</Paper>
				) : (
					<Group key={row.id} gap="xs" align="flex-start" wrap="nowrap" data-flip-id={row.id} ref={rowRef(row.id)}>
						{nameInput}
						{valueInput}
						{actions}
					</Group>
				);
			})}

			<Button variant="default" onClick={onAdd} style={{ alignSelf: 'flex-start' }}>
				{t.common.addField}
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
	const { t } = useT();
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

	const handleLogo = async (file: File | null) => {
		if (!file) return;
		setLogoError('');
		try {
			const logo = await resizeLogo(file);
			setBranding((current) => ({ ...current, logo }));
		} catch (error) {
			setLogoError(t.context.logoFailed);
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
			setSaveError(error instanceof StorageFullError ? t.common.storageFull : t.common.saveFailed);
		}
	};

	return (
		<>
			{/* Full width only on phones, where it's the first thing to tap */}
			<Button
				onClick={open}
				fullWidth={fullWidth && isMobile}
				size={fullWidth && isMobile ? 'lg' : 'sm'}
				leftSection={<BriefcaseIcon />}
				style={{ alignSelf: 'flex-start' }}
			>
				{t.context.button}
			</Button>

			<Modal opened={isOpen} onClose={() => setIsOpen(false)} title={t.context.title} size="lg" centered fullScreen={isMobile}>
				<Stack gap="md">
					<Tabs value={activeTab} onChange={setActiveTab}>
						<Tabs.List mb="md">
							<Tabs.Tab value="business">{t.context.tabBusiness}</Tabs.Tab>
							<Tabs.Tab value="options">{t.context.tabOptions}</Tabs.Tab>
						</Tabs.List>

						<AnimatedHeight animateKey={activeTab ?? ''}>
							<Tabs.Panel value="business" className="ei-fade-up">
								<Stack gap="sm" mb="lg">
									<TextInput
										label={t.context.businessName}
										description={t.context.businessNameHint}
										placeholder={t.context.businessNamePlaceholder}
										value={branding.name}
										onChange={(event) => setBranding({ ...branding, name: event.currentTarget.value })}
									/>
									<TextInput
										label={t.context.tagline}
										placeholder={t.context.taglinePlaceholder}
										value={branding.tagline}
										onChange={(event) => setBranding({ ...branding, tagline: event.currentTarget.value })}
									/>
									<div>
										<Text size="sm" fw={500} mb={4}>
											{t.context.logo}
										</Text>
										<Group gap="sm">
											{branding.logo !== '' && <Image src={branding.logo} alt={t.context.logoAlt} h={40} w="auto" fit="contain" />}
											<FileButton onChange={handleLogo} accept="image/png,image/jpeg,image/webp,image/svg+xml">
												{(props) => (
													<Button {...props} variant="default" size="xs">
														{branding.logo === '' ? t.context.uploadLogo : t.context.replaceLogo}
													</Button>
												)}
											</FileButton>
											{branding.logo !== '' && (
												<Button variant="subtle" color="red" size="xs" onClick={() => setBranding({ ...branding, logo: '' })}>
													{t.common.remove}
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
								<Divider label={t.context.details} labelPosition="left" mb="sm" />
								<FieldListEditor
									description={t.context.detailsHint}
									rows={draft.business}
									withValues
									showErrors={showErrors}
									labelPlaceholder={t.context.detailsPlaceholder}
									onChange={(rows) => setSection('business', rows)}
									onAdd={() => setSection('business', [...draft.business, createField()])}
								/>
							</Tabs.Panel>

							<Tabs.Panel value="options" className="ei-fade-up">
								<Stack gap="md">
									<Text size="sm" c="dimmed">
										{t.context.optionsHint}
									</Text>
									<Switch
										label={t.context.unitColumn}
										description={t.context.unitColumnHint}
										checked={draft.options.showUnit}
										onChange={(event) => setOption('showUnit', event.currentTarget.checked)}
									/>
									<Switch
										label={t.context.salesTax}
										description={t.context.salesTaxHint}
										checked={draft.options.showTax}
										onChange={(event) => setOption('showTax', event.currentTarget.checked)}
									/>
									<Switch
										label={t.context.deposit}
										description={t.context.depositHint}
										checked={draft.options.showDeposit}
										onChange={(event) => setOption('showDeposit', event.currentTarget.checked)}
									/>
								</Stack>
							</Tabs.Panel>
						</AnimatedHeight>
					</Tabs>

					{saveError !== '' && (
						<Text size="sm" c="red">
							{saveError}
						</Text>
					)}

					<Group justify="flex-end" gap="sm">
						<Button variant="subtle" color="gray" onClick={() => setIsOpen(false)}>
							{t.common.cancel}
						</Button>
						<Button onClick={save}>{t.common.save}</Button>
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
