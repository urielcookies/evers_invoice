import { useEffect, useMemo, useState } from 'react';
import { Box, Button, Center, Group, Loader, Modal, Stack, Text } from '@mantine/core';
import { useT } from '../../i18n/useT';
import { canShareFile, sharePdfFile } from '../../lib/download';
import { useIsMobile } from '../app/useIsMobile';
import PdfPages from './PdfPages';

interface InvoicePreviewProps {
	opened: boolean;
	/** The rendered PDF, or null while it's being built. */
	blob: Blob | null;
	/** Used when sending the PDF from a phone. */
	fileName: string;
	error: string;
	isDownloading: boolean;
	onClose: () => void;
	onDownload: () => void;
}

/**
 * Desktop: the browser's PDF viewer in a popup. Phones: full-screen page images, because
 * Android Chrome downloads PDFs instead of showing them and iPhones only show the first page inline.
 */
const InvoicePreview = ({ opened, blob, fileName, error, isDownloading, onClose, onDownload }: InvoicePreviewProps) => {
	const { t } = useT();
	const isMobile = useIsMobile();
	const [previewUrl, setPreviewUrl] = useState('');
	const file = useMemo(() => (blob ? new File([blob], fileName, { type: 'application/pdf' }) : null), [blob, fileName]);

	// One object URL per PDF (desktop only), released when it's replaced or the preview closes
	useEffect(() => {
		if (!blob || isMobile) return;
		const url = URL.createObjectURL(blob);
		setPreviewUrl(url);
		return () => {
			URL.revokeObjectURL(url);
			setPreviewUrl('');
		};
	}, [blob, isMobile]);

	if (isMobile) {
		return (
			<Modal opened={opened} onClose={onClose} title={t.preview.title} fullScreen padding="md">
				<Stack gap="md">
					{error !== '' ? (
						<Text c="red">{error}</Text>
					) : blob ? (
						<PdfPages blob={blob} />
					) : (
						<Center h="60vh">
							<Loader />
						</Center>
					)}
					{/* Room so the buttons below never cover the last page */}
					<Box h={72} />
				</Stack>
				<Group
					grow
					gap="sm"
					p="md"
					style={{
						position: 'fixed',
						left: 0,
						right: 0,
						bottom: 0,
						background: 'var(--mantine-color-body)',
						borderTop: '1px solid var(--mantine-color-default-border)',
						paddingBottom: 'calc(var(--mantine-spacing-md) + env(safe-area-inset-bottom))',
					}}
				>
					{file && canShareFile(file) && (
						<Button variant="default" h={44} onClick={() => sharePdfFile(file)}>
							{t.preview.sendPdf}
						</Button>
					)}
					<Button h={44} onClick={onDownload} loading={isDownloading} disabled={!blob}>
						{t.form.downloadPdf}
					</Button>
				</Group>
			</Modal>
		);
	}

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
					<iframe className="ei-fade-up" src={`${previewUrl}#toolbar=0&navpanes=0`} title={t.preview.frameTitle} style={{ width: '100%', height: '70vh', border: 0, borderRadius: 8, background: '#fff' }} />
				)}

				<Group justify="flex-end" gap="sm">
					<Button variant="default" component="a" href={previewUrl || undefined} target="_blank" rel="noopener" disabled={previewUrl === ''}>
						{t.preview.openNewTab}
					</Button>
					<Button onClick={onDownload} loading={isDownloading} disabled={!blob}>
						{t.form.downloadPdf}
					</Button>
				</Group>
			</Stack>
		</Modal>
	);
};

export default InvoicePreview;
