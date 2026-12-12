import { useMemo, useState } from 'react';
import { Button, Group, Modal, SegmentedControl, Stack, Text, TextInput } from '@mantine/core';
import type { InvoiceFormValues } from '../../lib/invoiceForm';
import type { Language } from '../../i18n/language';
import { useT } from '../../i18n/useT';
import { CheckIcon } from './icons';
import { createShareUrl, type SharedBusiness, type ShareMode } from '../../lib/share';

// Most apps handle much longer links, but some older texting apps start cutting them off around here
const LONG_LINK_WARNING = 8000;

interface ShareDialogProps {
	opened: boolean;
	values: InvoiceFormValues;
	/** The business details this invoice prints with. */
	business: SharedBusiness;
	onClose: () => void;
}

const ShareDialog = ({ opened, values, business, onClose }: ShareDialogProps) => {
	const { t, language: currentLanguage } = useT();
	const [mode, setMode] = useState<ShareMode>('view');
	// Defaults to the language you're using; pick Español when sending to someone who reads Spanish
	const [language, setLanguage] = useState<Language>(currentLanguage);
	const [feedback, setFeedback] = useState('');
	const [justCopied, setJustCopied] = useState(false);

	const url = useMemo(() => (opened ? createShareUrl(mode, values, business, language) : ''), [opened, mode, values, business, language]);
	const canUseShareSheet = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(url);
			setFeedback(t.share.copied);
			setJustCopied(true);
			setTimeout(() => setJustCopied(false), 2000);
		} catch {
			setFeedback(t.share.copyBlocked);
		}
	};

	const share = async () => {
		try {
			await navigator.share({ title: t.share.sheetTitle(values.number), url });
		} catch {
			// The person closed the share sheet — nothing to do
		}
	};

	const changeMode = (value: string) => {
		setMode(value === 'edit' ? 'edit' : 'view');
		setFeedback('');
	};

	return (
		<Modal opened={opened} onClose={onClose} title={t.share.title} size="lg" centered>
			<Stack gap="md">
				<SegmentedControl
					fullWidth
					value={mode}
					onChange={changeMode}
					data={[
						{ label: t.share.viewOnly, value: 'view' },
						{ label: t.share.editable, value: 'edit' },
					]}
				/>
				<Text size="sm" c="dimmed">
					{mode === 'view' ? t.share.viewDescription : t.share.editDescription}
				</Text>

				<div>
					<Text size="sm" fw={500} mb={4}>
						{t.share.language}
					</Text>
					<SegmentedControl
						value={language}
						onChange={(value) => {
							setLanguage(value === 'es' ? 'es' : 'en');
							setFeedback('');
						}}
						data={[
							{ label: 'English', value: 'en' },
							{ label: 'Español', value: 'es' },
						]}
					/>
				</div>

				<TextInput readOnly aria-label={t.share.linkLabel} value={url} onFocus={(event) => event.currentTarget.select()} />

				{url.length > LONG_LINK_WARNING && (
					<Text size="xs" c="orange">
						{t.share.longLink}
					</Text>
				)}

				<Text size="xs" c="dimmed">
					{t.share.privacy}
				</Text>

				<Group justify="space-between" gap="sm">
					<Text size="sm" c="teal">
						{feedback}
					</Text>
					<Group gap="sm">
						{canUseShareSheet && (
							<Button variant="default" onClick={share}>
								{t.share.shareSheet}
							</Button>
						)}
						<Button onClick={copy} color={justCopied ? 'teal' : undefined} leftSection={justCopied ? <CheckIcon /> : undefined}>
							{justCopied ? t.share.copiedShort : t.share.copy}
						</Button>
					</Group>
				</Group>
			</Stack>
		</Modal>
	);
};

export default ShareDialog;
