import { useEffect, useState } from 'react';
import { Anchor, Button, Center, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core';
import AppProvider from '../app/AppProvider';
import { useIsMobile } from '../app/useIsMobile';
import PdfPages from '../invoice/PdfPages';
import { canShareFile, downloadBlob, invoiceFileName, sharePdfFile } from '../../lib/download';
import { toPrintableInvoice } from '../../lib/invoiceForm';
import { renderInvoicePdf } from '../../lib/pdf';
import { applySharedLanguage, readShareHash, toPdfProfile, type SharedInvoice } from '../../lib/share';
import { useT } from '../../i18n/useT';

type ViewState = { status: 'loading' } | { status: 'invalid' } | { status: 'ready'; shared: SharedInvoice; blob: Blob; url: string };

/** Read-only page for "View only" share links: the PDF and a download button, nothing else. */
const SharedInvoiceContent = () => {
	const { t } = useT();
	const isMobile = useIsMobile();
	const [state, setState] = useState<ViewState>({ status: 'loading' });

	useEffect(() => {
		const result = readShareHash(window.location.hash);
		if (result.status !== 'ok') {
			setState({ status: 'invalid' });
			return;
		}

		const { shared } = result;
		applySharedLanguage(shared);
		let objectUrl = '';
		renderInvoicePdf({
			invoice: toPrintableInvoice(shared.values),
			profile: toPdfProfile(shared.business),
			business: shared.business.fields,
			options: shared.business.options,
		})
			.then((blob) => {
				objectUrl = URL.createObjectURL(blob);
				setState({ status: 'ready', shared, blob, url: objectUrl });
			})
			.catch(() => setState({ status: 'invalid' }));

		return () => {
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, []);

	if (state.status === 'loading') {
		return (
			<Center h="50vh">
				<Loader />
			</Center>
		);
	}

	if (state.status === 'invalid') {
		return (
			<Paper withBorder p="xl" radius="md">
				<Stack gap="sm" align="flex-start">
					<Title order={2} size="h3">
						{t.view.brokenTitle}
					</Title>
					<Text c="dimmed">{t.view.brokenBody}</Text>
					<Anchor href="/">{t.view.goHome}</Anchor>
				</Stack>
			</Paper>
		);
	}

	const { shared, blob, url } = state;
	const title = [shared.business.name, t.view.invoiceTitle(shared.values.number)].filter(Boolean).join(' · ');
	const fileName = invoiceFileName(shared.values.number, shared.values.billTo);
	const file = new File([blob], fileName, { type: 'application/pdf' });

	// Phones: page images (Android downloads PDFs instead of showing them) and big buttons
	if (isMobile) {
		return (
			<Stack gap="md">
				<Title order={2} size="h4">
					{title}
				</Title>
				<Group grow gap="sm">
					{canShareFile(file) && (
						<Button variant="default" h={44} onClick={() => sharePdfFile(file)}>
							{t.preview.sendPdf}
						</Button>
					)}
					<Button h={44} onClick={() => downloadBlob(blob, fileName)}>
						{t.form.downloadPdf}
					</Button>
				</Group>
				<PdfPages blob={blob} />
			</Stack>
		);
	}

	return (
		<Stack gap="md">
			<Group justify="space-between" align="center">
				<Title order={2} size="h3">
					{title}
				</Title>
				<Group gap="sm">
					<Button variant="default" component="a" href={url} target="_blank" rel="noopener">
						{t.view.openPdf}
					</Button>
					<Button onClick={() => downloadBlob(blob, fileName)}>{t.form.downloadPdf}</Button>
				</Group>
			</Group>
			<iframe src={`${url}#toolbar=0&navpanes=0`} title={t.view.frameTitle} style={{ width: '100%', height: '80vh', border: 0, borderRadius: 8, background: '#fff' }} />
		</Stack>
	);
};

const SharedInvoiceView = () => (
	<AppProvider>
		<SharedInvoiceContent />
	</AppProvider>
);

export default SharedInvoiceView;
