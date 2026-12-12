import { ActionIcon, Box, Button, Group, Paper, ScrollArea, Stack, Text, TextInput } from '@mantine/core';
import { createLineItem, type LineItem } from '../../lib/db';
import { formatMoney, lineTotal } from '../../lib/totals';
import { useIsMobile } from '../app/useIsMobile';
import { TrashIcon } from './icons';
import NumberField from './NumberField';

interface LineItemsEditorProps {
	items: LineItem[];
	showUnit: boolean;
	/** Shown above the items, with the first description highlighted. */
	error?: string;
	onChange: (items: LineItem[]) => void;
}

const toCents = (dollars: number) => Math.round(dollars * 100);

const LineItemsEditor = ({ items, showUnit, error, onChange }: LineItemsEditorProps) => {
	const isMobile = useIsMobile();

	const updateItem = (id: string, patch: Partial<LineItem>) => {
		onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
	};

	const removeItem = (id: string) => onChange(items.filter((row) => row.id !== id));

	const inputs = (item: LineItem, index: number) => ({
		description: (
			<TextInput
				error={error !== undefined && index === 0}
				aria-label="Description"
				label={isMobile ? 'Description' : undefined}
				placeholder="e.g. Color coat, Santa Fe finish"
				value={item.description}
				onChange={(event) => updateItem(item.id, { description: event.currentTarget.value })}
				style={isMobile ? undefined : { flex: 1 }}
			/>
		),
		quantity: (
			<NumberField
				aria-label="Quantity"
				label={isMobile ? 'Qty' : undefined}
				value={item.quantity}
				onNumberChange={(quantity) => updateItem(item.id, { quantity })}
				min={0}
				decimalScale={2}
				thousandSeparator
				hideControls
				inputMode="decimal"
				w={isMobile ? undefined : 80}
			/>
		),
		unit: (
			<TextInput
				aria-label="Unit"
				label={isMobile ? 'Unit' : undefined}
				placeholder="sq ft"
				value={item.unit}
				onChange={(event) => updateItem(item.id, { unit: event.currentTarget.value })}
				w={isMobile ? undefined : 80}
			/>
		),
		unitPrice: (
			<NumberField
				aria-label="Unit price"
				label={isMobile ? 'Unit price' : undefined}
				value={item.unitPrice / 100}
				onNumberChange={(dollars) => updateItem(item.id, { unitPrice: toCents(dollars) })}
				min={0}
				prefix="$"
				decimalScale={2}
				fixedDecimalScale
				thousandSeparator
				hideControls
				inputMode="decimal"
				w={isMobile ? undefined : 120}
			/>
		),
	});

	const addButton = (
		<Button variant="subtle" size="xs" onClick={() => onChange([...items, createLineItem()])} style={{ alignSelf: 'flex-start' }}>
			+ Add line item
		</Button>
	);

	const errorMessage = error ? (
		<Text size="sm" c="red">
			{error}
		</Text>
	) : null;

	// Phones: one card per line item, no sideways scrolling
	if (isMobile) {
		return (
			<Stack gap="sm">
				{errorMessage}
				{items.map((item, index) => {
					const field = inputs(item, index);
					return (
						<Paper key={item.id} withBorder p="sm" radius="md" bg="var(--mantine-color-default)">
							<Stack gap="xs">
								<Group justify="space-between">
									<Text size="xs" fw={600} c="dimmed">
										Item {index + 1}
									</Text>
									<ActionIcon variant="subtle" color="red" size="xl" aria-label="Remove line item" disabled={items.length === 1} onClick={() => removeItem(item.id)}>
										<TrashIcon />
									</ActionIcon>
								</Group>
								{field.description}
								<Group gap="xs" grow wrap="nowrap" align="flex-start">
									{field.quantity}
									{showUnit && field.unit}
									{field.unitPrice}
								</Group>
								<Group justify="space-between">
									<Text size="sm" c="dimmed">
										Amount
									</Text>
									<Text fw={700}>{formatMoney(lineTotal(item))}</Text>
								</Group>
							</Stack>
						</Paper>
					);
				})}
				{addButton}
			</Stack>
		);
	}

	return (
		<Stack gap="xs">
			{errorMessage}
			<ScrollArea type="auto" offsetScrollbars>
				<Stack gap="xs" miw={640}>
					<Group gap="xs" wrap="nowrap">
						<Text size="xs" fw={600} c="dimmed" style={{ flex: 1 }}>
							Description
						</Text>
						<Text size="xs" fw={600} c="dimmed" w={80}>
							Qty
						</Text>
						{showUnit && (
							<Text size="xs" fw={600} c="dimmed" w={80}>
								Unit
							</Text>
						)}
						<Text size="xs" fw={600} c="dimmed" w={120}>
							Unit price
						</Text>
						<Text size="xs" fw={600} c="dimmed" w={100} ta="right">
							Amount
						</Text>
						<Box w={28} />
					</Group>

					{items.map((item, index) => {
						const field = inputs(item, index);
						return (
							<Group key={item.id} gap="xs" wrap="nowrap">
								{field.description}
								{field.quantity}
								{showUnit && field.unit}
								{field.unitPrice}
								<Text w={100} ta="right" fw={500}>
									{formatMoney(lineTotal(item))}
								</Text>
								<ActionIcon variant="subtle" color="red" aria-label="Remove line item" disabled={items.length === 1} onClick={() => removeItem(item.id)}>
									<TrashIcon />
								</ActionIcon>
							</Group>
						);
					})}
				</Stack>
			</ScrollArea>
			{addButton}
		</Stack>
	);
};

export default LineItemsEditor;
