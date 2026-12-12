import { useEffect, useState } from 'react';
import { Button, Group, Modal, Paper, Radio, Stack, Text } from '@mantine/core';
import { isEqual } from 'lodash-es';
import { contextRepo, createEmptyProfile, profileRepo, useContextSettings, useProfile, type Field } from '../../lib/db';
import { hasFormContent, type InvoiceDraft, type InvoiceFormValues } from '../../lib/invoiceForm';
import { applySharedLanguage, clearShareHash, readShareHash, type SharedBusiness, type SharedInvoice } from '../../lib/share';
import { useT } from '../../i18n/useT';

type BusinessChoice = 'save' | 'invoiceOnly' | 'mine';

interface SharedInvoiceImportProps {
	/** The draft that was on this device before the link was opened. */
	existingDraft: InvoiceDraft | null;
	/** `businessOverride` is set when the sender's details are used for this invoice only. */
	onImport: (values: InvoiceFormValues, businessOverride: SharedBusiness | null) => void;
	onInvalidLink: () => void;
}

const comparable = (name: string, fields: Field[]) => ({ name: name.trim(), fields: fields.map(({ label, value }) => ({ label, value })) });

/**
 * Opens an editable share link into the form. Always asks before using the sender's business
 * details, so nothing in the Business profile is replaced without the person seeing it first.
 */
const SharedInvoiceImport = ({ existingDraft, onImport, onInvalidLink }: SharedInvoiceImportProps) => {
	const context = useContextSettings();
	const profile = useProfile();
	const { t } = useT();
	const [pending, setPending] = useState<SharedInvoice | null>(null);
	const [choice, setChoice] = useState<BusinessChoice>('save');

	const hasOwnBusiness = (profile?.name ?? '').trim() !== '' || context.business.length > 0;
	const sameBusiness = (shared: SharedInvoice) =>
		isEqual(comparable(profile?.name ?? '', context.business), comparable(shared.business.name, shared.business.fields));
	const draftWouldBeLost = existingDraft !== null && existingDraft.savedId === null && hasFormContent(existingDraft.values);

	const saveToBusinessContext = async (business: SharedBusiness) => {
		const base = profile ?? createEmptyProfile();
		await contextRepo.update({ business: business.fields, options: business.options });
		await profileRepo.save({
			name: business.name,
			tagline: business.tagline,
			logo: base.logo,
			defaults: { ...base.defaults, thankYouNote: business.thankYouNote },
		});
	};

	const open = async (shared: SharedInvoice, businessChoice: BusinessChoice) => {
		if (businessChoice === 'save') await saveToBusinessContext(shared.business);
		onImport(shared.values, businessChoice === 'invoiceOnly' ? shared.business : null);
		clearShareHash();
		setPending(null);
	};

	// Runs once on page load: is there a share link in the address bar?
	useEffect(() => {
		const result = readShareHash(window.location.hash);
		if (result.status === 'none') return;
		if (result.status === 'invalid') {
			clearShareHash();
			onInvalidLink();
			return;
		}

		const { shared } = result;
		applySharedLanguage(shared);
		// Same business as here and nothing to lose: no question needed
		if (sameBusiness(shared) && !draftWouldBeLost) {
			void open(shared, 'mine');
			return;
		}
		setChoice('save');
		setPending(shared);
		// eslint-disable-next-line react-hooks/exhaustive-deps -- only on first load
	}, []);

	const cancel = () => {
		clearShareHash();
		setPending(null);
	};

	if (!pending) return null;
	const { business } = pending;
	const askAboutBusiness = !sameBusiness(pending);
	const summary = business.fields.filter((field) => field.value.trim() !== '').slice(0, 3);

	return (
		<Modal opened onClose={cancel} title={t.importShared.title} centered>
			<Stack gap="md">
				{askAboutBusiness && (
					<>
						<Paper withBorder p="sm" radius="md">
							<Text size="xs" c="dimmed" mb={4}>
								{t.importShared.from}
							</Text>
							<Text fw={600}>{business.name || t.importShared.unnamedBusiness}</Text>
							{summary.map((field) => (
								<Text key={field.id} size="sm" c="dimmed">
									{field.value}
								</Text>
							))}
						</Paper>

						<Radio.Group label={t.importShared.question} value={choice} onChange={(value) => setChoice(value as BusinessChoice)}>
							<Stack gap="sm" mt="xs">
								<Radio value="save" label={t.importShared.save} description={t.importShared.saveHint} />
								<Radio value="invoiceOnly" label={t.importShared.invoiceOnly} description={t.importShared.invoiceOnlyHint} />
								{hasOwnBusiness && <Radio value="mine" label={t.importShared.mine} description={t.importShared.mineHint} />}
							</Stack>
						</Radio.Group>
					</>
				)}

				{draftWouldBeLost && (
					<Text size="sm" c="orange">
						{t.importShared.draftWarning}
					</Text>
				)}

				<Group justify="flex-end" gap="sm">
					<Button variant="subtle" color="gray" onClick={cancel}>
						{t.common.cancel}
					</Button>
					<Button onClick={() => open(pending, askAboutBusiness ? choice : 'mine')}>{t.importShared.open}</Button>
				</Group>
			</Stack>
		</Modal>
	);
};

export default SharedInvoiceImport;
