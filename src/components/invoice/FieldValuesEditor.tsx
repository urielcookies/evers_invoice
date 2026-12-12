import { useState } from 'react';
import { ActionIcon, Button, Group, Stack, Text, TextInput } from '@mantine/core';
import { createField, type Field } from '../../lib/db';
import { useT } from '../../i18n/useT';
import { useIsMobile } from '../app/useIsMobile';
import { PencilIcon, TrashIcon } from './icons';

interface FieldRowProps {
	field: Field;
	startRenaming: boolean;
	onChange: (patch: Partial<Field>) => void;
	onRemove: () => void;
}

/**
 * The field name reads as a plain label (with ✏️ to rename), so it doesn't look like a second box
 * to fill in. Only the value is an input.
 */
const FieldRow = ({ field, startRenaming, onChange, onRemove }: FieldRowProps) => {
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
			<ActionIcon variant="subtle" color="gray" size={isMobile ? 'lg' : 'sm'} aria-label={t.fields.rename(field.label)} onClick={() => setIsRenaming(true)}>
				<PencilIcon />
			</ActionIcon>
		</Group>
	);

	return (
		<Stack gap={4}>
			{label}
			<Group gap="xs" wrap="nowrap">
				<TextInput
					aria-label={field.label || t.common.value}
					value={field.value}
					onChange={(event) => onChange({ value: event.currentTarget.value })}
					style={{ flex: 1 }}
				/>
				<ActionIcon variant="subtle" color="red" size={isMobile ? 'xl' : 'md'} aria-label={t.fields.remove(field.label)} onClick={onRemove}>
					<TrashIcon />
				</ActionIcon>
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

	const updateField = (id: string, patch: Partial<Field>) => {
		onChange(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));
	};

	const addField = () => {
		const field = createField();
		setNewFieldId(field.id);
		onChange([...fields, field]);
	};

	return (
		<Stack gap="md">
			{fields.map((field) => (
				<FieldRow
					key={field.id}
					field={field}
					startRenaming={field.id === newFieldId}
					onChange={(patch) => updateField(field.id, patch)}
					onRemove={() => onChange(fields.filter((item) => item.id !== field.id))}
				/>
			))}
			<Button variant="subtle" size="xs" onClick={addField} style={{ alignSelf: 'flex-start' }}>
				{t.common.addField}
			</Button>
		</Stack>
	);
};

export default FieldValuesEditor;
