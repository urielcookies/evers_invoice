import { useState } from 'react';
import { ActionIcon, Badge, Box, Button, Group, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { createField, type Field } from '../../lib/db';
import { useT } from '../../i18n/useT';
import { useIsMobile } from '../app/useIsMobile';
import { useRowTransitions } from '../app/useRowTransitions';
import { PencilIcon, TrashIcon } from './icons';
import LabelToggle from './LabelToggle';

interface FieldRowProps {
	field: Field;
	/** The first filled-in field prints as the bold title, so its name never prints. */
	isHeadline: boolean;
	/** The first field (Company name / Job name) is always the title, so it can't be renamed or removed. */
	isLocked: boolean;
	startRenaming: boolean;
	rowRef?: (element: HTMLElement | null) => void;
	onChange: (patch: Partial<Field>) => void;
	onRemove: () => void;
}

/**
 * The field name reads as a plain label (with ✏️ to rename), so it doesn't look like a second box
 * to fill in. Only the value is an input.
 */
const FieldRow = ({ field, isHeadline, isLocked, startRenaming, rowRef, onChange, onRemove }: FieldRowProps) => {
	const { t } = useT();
	const isMobile = useIsMobile();
	const [isRenaming, setIsRenaming] = useState(startRenaming);

	const label = isRenaming ? (
		<TextInput
			size="xs"
			autoFocus
			aria-label={t.common.fieldName}
			placeholder={t.common.fieldName}
			value={field.label}
			onChange={(event) => onChange({ label: event.currentTarget.value })}
			onBlur={() => setIsRenaming(false)}
			onKeyDown={(event) => {
				if (event.key === 'Enter') event.currentTarget.blur();
			}}
			maw={240}
		/>
	) : (
		<Group gap={2} wrap="nowrap">
			<Text size="sm" fw={500} c={field.label ? undefined : 'dimmed'} fs={field.label ? undefined : 'italic'}>
				{field.label || t.common.fieldName}
			</Text>
			{!isLocked && (
				<ActionIcon variant="subtle" color="gray" size={isMobile ? 'lg' : 'sm'} aria-label={t.fields.rename(field.label)} onClick={() => setIsRenaming(true)}>
					<PencilIcon />
				</ActionIcon>
			)}
			{isHeadline ? (
				<Tooltip label={t.fields.headlineHint} multiline maw={260} withArrow events={{ hover: true, focus: true, touch: true }}>
					<Badge variant="light" size="sm" ml={4} style={{ cursor: 'help' }}>
						{t.fields.headline}
					</Badge>
				</Tooltip>
			) : (
				<LabelToggle field={field} onChange={onChange} />
			)}
		</Group>
	);

	return (
		<Stack gap={4} ref={rowRef}>
			{label}
			<Group gap="xs" wrap="nowrap">
				<TextInput
					aria-label={field.label || t.common.value}
					value={field.value}
					onChange={(event) => onChange({ value: event.currentTarget.value })}
					style={{ flex: 1 }}
				/>
				{isLocked ? (
					// Keeps the value box the same width as the rows below
					<Box w={isMobile ? 44 : 28} style={{ flexShrink: 0 }} />
				) : (
					<ActionIcon variant="subtle" color="red" size={isMobile ? 'xl' : 'md'} aria-label={t.fields.remove(field.label)} onClick={onRemove}>
						<TrashIcon />
					</ActionIcon>
				)}
			</Group>
		</Stack>
	);
};

interface FieldValuesEditorProps {
	fields: Field[];
	onChange: (fields: Field[]) => void;
}

/** Bill to / Project rows. Field names can be renamed, removed or added for just this invoice. */
const FieldValuesEditor = ({ fields, onChange }: FieldValuesEditorProps) => {
	const { t } = useT();
	// A field added with "+ Add field" opens straight into naming it
	const [newFieldId, setNewFieldId] = useState<string | null>(null);
	const { rowRef, removeRow } = useRowTransitions(fields, onChange);

	const updateField = (id: string, patch: Partial<Field>) => {
		onChange(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));
	};

	const addField = () => {
		const field = createField();
		setNewFieldId(field.id);
		onChange([...fields, field]);
	};

	// Same rule as the PDF: the first field with a value is the bold title
	const firstFilled = fields.findIndex((field) => field.value.trim() !== '');
	const headlineIndex = firstFilled === -1 ? 0 : firstFilled;

	return (
		<Stack gap="md">
			{fields.map((field, index) => (
				<FieldRow
					key={field.id}
					field={field}
					isHeadline={index === headlineIndex}
					isLocked={index === 0}
					startRenaming={field.id === newFieldId}
					rowRef={rowRef(field.id)}
					onChange={(patch) => updateField(field.id, patch)}
					onRemove={() => removeRow(field.id)}
				/>
			))}
			<Button variant="subtle" size="xs" onClick={addField} style={{ alignSelf: 'flex-start' }}>
				{t.common.addField}
			</Button>
		</Stack>
	);
};

export default FieldValuesEditor;
