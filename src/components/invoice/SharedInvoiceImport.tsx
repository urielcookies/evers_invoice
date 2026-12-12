import { useEffect, useState } from 'react';
import { Button, Group, Modal, Paper, Radio, Stack, Text } from '@mantine/core';
import { isEqual } from 'lodash-es';
import { contextRepo, createEmptyProfile, profileRepo, useContextSettings, useProfile, type Field } from '../../lib/db';
import { hasFormContent, type InvoiceDraft, type InvoiceFormValues } from '../../lib/invoiceForm';
import { clearShareHash, readShareHash, type SharedBusiness, type SharedInvoice } from '../../lib/share';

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
 * details, so nothing in Business context is replaced without the person seeing it first.
 */
const SharedInvoiceImport = ({ existingDraft, onImport, onInvalidLink }: SharedInvoiceImportProps) => {
	const context = useContextSettings();
	const profile = useProfile();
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
			defaults: { ...base.defaults, paymentInstructions: business.paymentInstructions, thankYouNote: business.thankYouNote },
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
		<Modal opened onClose={cancel} title="Open shared invoice?" centered>
			<Stack gap="md">
				{askAboutBusiness && (
					<>
						<Paper withBorder p="sm" radius="md">
							<Text size="xs" c="dimmed" mb={4}>
								This invoice is from
							</Text>
							<Text fw={600}>{business.name || 'A business without a name'}</Text>
							{summary.map((field) => (
								<Text key={field.id} size="sm" c="dimmed">
									{field.value}
								</Text>
							))}
						</Paper>

						<Radio.Group label="How should these business details be used?" value={choice} onChange={(value) => setChoice(value as BusinessChoice)}>
							<Stack gap="sm" mt="xs">
								<Radio value="save" label="Save to my Business context" description="Future invoices will use these details too." />
								<Radio value="invoiceOnly" label="Use for this invoice only" description="Your Business context stays as it is." />
								{hasOwnBusiness && <Radio value="mine" label="Use my own business details" description="The invoice will show your business instead." />}
							</Stack>
						</Radio.Group>
					</>
				)}

				{draftWouldBeLost && (
					<Text size="sm" c="orange">
						The invoice you were working on hasn’t been downloaded yet and will be replaced.
					</Text>
				)}

				<Group justify="flex-end" gap="sm">
					<Button variant="subtle" color="gray" onClick={cancel}>
						Cancel
					</Button>
					<Button onClick={() => open(pending, askAboutBusiness ? choice : 'mine')}>Open invoice</Button>
				</Group>
			</Stack>
		</Modal>
	);
};

export default SharedInvoiceImport;
