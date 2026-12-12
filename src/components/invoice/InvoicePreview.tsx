import { useEffect, useState } from 'react';
import { Button, Center, Group, Loader, Modal, Stack, Text } from '@mantine/core';
import { useT } from '../../i18n/useT';

interface InvoicePreviewProps {
	opened: boolean;
	/** The rendered PDF, or null while it's being built. */
	blob: Blob | null;
	error: string;
	isDownloading: boolean;
	onClose: () => void;
	onDownload: () => void;
}

/** Shows a rendered PDF in a popup. Phones often can't show PDFs inline, so it also offers a new tab. */
const InvoicePreview = ({ opened, blob, error, isDownloading, onClose, onDownload }: InvoicePreviewProps) => {
	const { t } = useT();
	const [previewUrl, setPreviewUrl] = useState('');

	// One object URL per PDF, released when it's replaced or the preview closes
	useEffect(() => {
		if (!blob) return;
		const url = URL.createObjectURL(blob);
		setPreviewUrl(url);
		return () => {
			URL.revokeObjectURL(url);
			setPreviewUrl('');
		};
	}, [blob]);

	return (
		<Modal opened={opened} onClose={onClose} title={t.preview.title} size="auto" centered>
			<Stack gap="md" w="min(860px, 90vw)">
				{error !== '' ? (
					<Text c="red">{error}</Text>
				) : previewUrl === '' ? (
					<Center h="70vh">
						<Loader />
					</Center>
				) : (
					<iframe src={`${previewUrl}#toolbar=0&navpanes=0`} title={t.preview.frameTitle} style={{ width: '100%', height: '70vh', border: 0, borderRadius: 8, background: '#fff' }} />
				)}

				<Group justify="space-between" gap="sm">
					<Text size="xs" c="dimmed">
						{t.preview.phoneHint}
					</Text>
					<Group gap="sm">
						<Button variant="default" component="a" href={previewUrl || undefined} target="_blank" rel="noopener" disabled={previewUrl === ''}>
							{t.preview.openNewTab}
						</Button>
						<Button onClick={onDownload} loading={isDownloading} disabled={!blob}>
							{t.form.downloadPdf}
						</Button>
					</Group>
				</Group>
			</Stack>
		</Modal>
	);
};

export default InvoicePreview;
