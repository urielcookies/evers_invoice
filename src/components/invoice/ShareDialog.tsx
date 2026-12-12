import { useMemo, useState } from 'react';
import { Button, Group, Modal, SegmentedControl, Stack, Text, TextInput } from '@mantine/core';
import type { InvoiceFormValues } from '../../lib/invoiceForm';
import { createShareUrl, type SharedBusiness, type ShareMode } from '../../lib/share';

// Most apps handle much longer links, but some older texting apps start cutting them off around here
const LONG_LINK_WARNING = 8000;

const MODE_DESCRIPTIONS: Record<ShareMode, string> = {
	view: 'They see the finished invoice and can download the PDF. Nothing to fill in.',
	edit: 'They get the full form, filled in exactly like yours, and can change anything before downloading.',
};

interface ShareDialogProps {
	opened: boolean;
	values: InvoiceFormValues;
	/** The business details this invoice prints with. */
	business: SharedBusiness;
	onClose: () => void;
}

const ShareDialog = ({ opened, values, business, onClose }: ShareDialogProps) => {
	const [mode, setMode] = useState<ShareMode>('view');
	const [feedback, setFeedback] = useState('');

	const url = useMemo(() => (opened ? createShareUrl(mode, values, business) : ''), [opened, mode, values, business]);
	const canUseShareSheet = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url);
			setFeedback('Link copied — paste it into a text or email.');
		} catch {
			setFeedback('Copying was blocked. Select the link above and copy it manually.');
		}
	};

	const share = async () => {
		try {
			await navigator.share({ title: `Invoice ${values.number}`, url });
		} catch {
			// The person closed the share sheet — nothing to do
		}
	};

	const changeMode = (value: string) => {
		setMode(value === 'edit' ? 'edit' : 'view');
		setFeedback('');
	};

	return (
		<Modal opened={opened} onClose={onClose} title="Share invoice" size="lg" centered>
			<Stack gap="md">
				<SegmentedControl
					fullWidth
					value={mode}
					onChange={changeMode}
					data={[
						{ label: 'View only', value: 'view' },
						{ label: 'Editable', value: 'edit' },
					]}
				/>
				<Text size="sm" c="dimmed">
					{MODE_DESCRIPTIONS[mode]}
				</Text>

				<TextInput readOnly aria-label="Share link" value={url} onFocus={(event) => event.currentTarget.select()} />

				{url.length > LONG_LINK_WARNING && (
					<Text size="xs" c="orange">
						This link is very long. If it gets cut off when you send it, try shortening the notes or line item descriptions.
					</Text>
				)}

				<Text size="xs" c="dimmed">
					Anyone with the link can see this invoice. The logo isn’t included in shared links. Links are a snapshot — share again after making changes.
				</Text>

				<Group justify="space-between" gap="sm">
					<Text size="sm" c="teal">
						{feedback}
					</Text>
					<Group gap="sm">
						{canUseShareSheet && (
							<Button variant="default" onClick={share}>
								Share…
							</Button>
						)}
						<Button onClick={copy}>Copy link</Button>
					</Group>
				</Group>
			</Stack>
		</Modal>
	);
};

export default ShareDialog;
