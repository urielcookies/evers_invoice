import { ActionIcon, Box, Button, Group, Paper, ScrollArea, Stack, Text, TextInput } from '@mantine/core';
import { createLineItem, type LineItem } from '../../lib/db';
import { formatMoney, lineTotal } from '../../lib/totals';
import { useT } from '../../i18n/useT';
import { useIsMobile } from '../app/useIsMobile';
import { useRowTransitions } from '../app/useRowTransitions';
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
	const { t } = useT();

	const updateItem = (id: string, patch: Partial<LineItem>) => {
		onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
	};

	const { rowRef, removeRow: removeItem } = useRowTransitions(items, onChange);

	const inputs = (item: LineItem, index: number) => ({
		description: (
			<TextInput
				error={error !== undefined && index === 0}
				aria-label={t.lineItems.description}
				label={isMobile ? t.lineItems.description : undefined}
				placeholder={t.lineItems.descriptionPlaceholder}
				value={item.description}
				onChange={(event) => updateItem(item.id, { description: event.currentTarget.value })}
				style={isMobile ? undefined : { flex: 1 }}
			/>
		),
		quantity: (
			<NumberField
				aria-label={t.lineItems.quantity}
				label={isMobile ? t.lineItems.qty : undefined}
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
				aria-label={t.lineItems.unit}
				label={isMobile ? t.lineItems.unit : undefined}
				placeholder={t.lineItems.unitPlaceholder}
				value={item.unit}
				onChange={(event) => updateItem(item.id, { unit: event.currentTarget.value })}
				w={isMobile ? undefined : 80}
			/>
		),
		unitPrice: (
			<NumberField
				aria-label={t.lineItems.unitPrice}
				label={isMobile ? t.lineItems.unitPrice : undefined}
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
			{t.lineItems.add}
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
						<Paper key={item.id} withBorder p="sm" radius="md" bg="var(--mantine-color-default)" ref={rowRef(item.id)}>
							<Stack gap="xs">
								<Group justify="space-between">
									<Text size="xs" fw={600} c="dimmed">
										{t.lineItems.item(index + 1)}
									</Text>
									<ActionIcon variant="subtle" color="red" size="xl" aria-label={t.lineItems.remove} disabled={items.length === 1} onClick={() => removeItem(item.id)}>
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
										{t.lineItems.amount}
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
							{t.lineItems.description}
						</Text>
						<Text size="xs" fw={600} c="dimmed" w={80}>
							{t.lineItems.qty}
						</Text>
						{showUnit && (
							<Text size="xs" fw={600} c="dimmed" w={80}>
								{t.lineItems.unit}
							</Text>
						)}
						<Text size="xs" fw={600} c="dimmed" w={120}>
							{t.lineItems.unitPrice}
						</Text>
						<Text size="xs" fw={600} c="dimmed" w={100} ta="right">
							{t.lineItems.amount}
						</Text>
						<Box w={28} />
					</Group>

					{items.map((item, index) => {
						const field = inputs(item, index);
						return (
							<Group key={item.id} gap="xs" wrap="nowrap" ref={rowRef(item.id)}>
								{field.description}
								{field.quantity}
								{showUnit && field.unit}
								{field.unitPrice}
								<Text w={100} ta="right" fw={500}>
									{formatMoney(lineTotal(item))}
								</Text>
								<ActionIcon variant="subtle" color="red" aria-label={t.lineItems.remove} disabled={items.length === 1} onClick={() => removeItem(item.id)}>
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
