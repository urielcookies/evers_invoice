import { ActionIcon, Button, Group, Stack, TextInput } from '@mantine/core';
import { createField, type Field } from '../../lib/db';
import { useT } from '../../i18n/useT';
import { useIsMobile } from '../app/useIsMobile';
import { TrashIcon } from './icons';

interface FieldValuesEditorProps {
	fields: Field[];
	onChange: (fields: Field[]) => void;
}

/** Bill to / Project rows. Field names can be renamed, removed or added for just this invoice. */
const FieldValuesEditor = ({ fields, onChange }: FieldValuesEditorProps) => {
	const isMobile = useIsMobile();
	const { t } = useT();

	const updateField = (id: string, patch: Partial<Field>) => {
		onChange(fields.map((field) => (field.id === id ? { ...field, ...patch } : field)));
	};

	return (
		<Stack gap={isMobile ? 'md' : 'xs'}>
			{fields.map((field) => {
				const nameInput = (
					<TextInput
						aria-label={t.common.fieldName}
						placeholder={t.common.fieldName}
						variant="filled"
						size={isMobile ? 'xs' : 'sm'}
						value={field.label}
						onChange={(event) => updateField(field.id, { label: event.currentTarget.value })}
						w={isMobile ? '100%' : 160}
						style={{ flexShrink: 0 }}
					/>
				);
				const valueInput = (
					<TextInput
						aria-label={field.label || t.common.value}
						placeholder={field.label}
						value={field.value}
						onChange={(event) => updateField(field.id, { value: event.currentTarget.value })}
						style={{ flex: 1 }}
					/>
				);
				const removeButton = (
					<ActionIcon
						variant="subtle"
						color="red"
						size={isMobile ? 'xl' : 'md'}
						mt={isMobile ? 0 : 4}
						aria-label={t.fields.remove(field.label)}
						onClick={() => onChange(fields.filter((item) => item.id !== field.id))}
					>
						<TrashIcon />
					</ActionIcon>
				);

				// Phones: the name sits above the value, so the value gets the full width
				return isMobile ? (
					<Stack key={field.id} gap={4}>
						{nameInput}
						<Group gap="xs" wrap="nowrap">
							{valueInput}
							{removeButton}
						</Group>
					</Stack>
				) : (
					<Group key={field.id} gap="xs" wrap="nowrap" align="flex-start">
						{nameInput}
						{valueInput}
						{removeButton}
					</Group>
				);
			})}
			<Button variant="subtle" size="xs" onClick={() => onChange([...fields, createField()])} style={{ alignSelf: 'flex-start' }}>
				{t.common.addField}
			</Button>
		</Stack>
	);
};

export default FieldValuesEditor;
