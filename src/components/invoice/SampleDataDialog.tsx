import { Button, Divider, Group, Modal, Stack, Text } from '@mantine/core';
import { contextRepo, createEmptyProfile, profileRepo, useProfile } from '../../lib/db';
import { createSampleBusiness } from '../../lib/sampleInvoice';
import { useT } from '../../i18n/useT';

interface SampleDataDialogProps {
	opened: boolean;
	onClose: () => void;
	onFillInvoice: () => void;
	onClearInvoice: () => void;
}

/** Temporary testing tool: fill or clear the Business profile, the invoice, or both. */
const SampleDataDialog = ({ opened, onClose, onFillInvoice, onClearInvoice }: SampleDataDialogProps) => {
	const { t } = useT();
	const profile = useProfile();

	const fillBusiness = async () => {
		const sample = createSampleBusiness();
		await profileRepo.save({ ...(profile ?? createEmptyProfile()), name: sample.name, tagline: sample.tagline });
		await contextRepo.update({ business: sample.fields, options: { showUnit: true, showTax: true, showDeposit: true } });
	};

	const clearBusiness = async () => {
		await profileRepo.save({ ...(profile ?? createEmptyProfile()), name: '', tagline: '', logo: '' });
		await contextRepo.update({ business: [], options: { showUnit: false, showTax: false, showDeposit: false } });
	};

	const run = (...actions: (() => void | Promise<void>)[]) => async () => {
		for (const action of actions) await action();
		onClose();
	};

	const row = (label: string, fill: () => Promise<void>, clear: () => Promise<void>) => (
		<Group justify="space-between" wrap="nowrap">
			<Text fw={500}>{label}</Text>
			<Group gap="xs" wrap="nowrap">
				<Button variant="light" size="xs" onClick={fill}>
					{t.sampleData.fill}
				</Button>
				<Button variant="subtle" color="red" size="xs" onClick={clear}>
					{t.sampleData.clear}
				</Button>
			</Group>
		</Group>
	);

	return (
		<Modal opened={opened} onClose={onClose} title={t.sampleData.title} centered>
			<Stack gap="md">
				<Text size="sm" c="dimmed">
					{t.sampleData.hint}
				</Text>
				{row(t.sampleData.businessProfile, run(fillBusiness), run(clearBusiness))}
				{row(t.sampleData.invoice, run(onFillInvoice), run(onClearInvoice))}
				<Divider />
				{row(t.sampleData.everything, run(fillBusiness, onFillInvoice), run(clearBusiness, onClearInvoice))}
			</Stack>
		</Modal>
	);
};

export default SampleDataDialog;
