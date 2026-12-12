import { useEffect, useState } from 'react';
import { Anchor, Button, Center, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core';
import AppProvider from '../app/AppProvider';
import { downloadBlob, invoiceFileName } from '../../lib/download';
import { toPrintableInvoice } from '../../lib/invoiceForm';
import { renderInvoicePdf } from '../../lib/pdf';
import { readShareHash, toPdfProfile, type SharedInvoice } from '../../lib/share';

type ViewState = { status: 'loading' } | { status: 'invalid' } | { status: 'ready'; shared: SharedInvoice; blob: Blob; url: string };

/** Read-only page for "View only" share links: the PDF and a download button, nothing else. */
const SharedInvoiceContent = () => {
	const [state, setState] = useState<ViewState>({ status: 'loading' });

	useEffect(() => {
		const result = readShareHash(window.location.hash);
		if (result.status !== 'ok') {
			setState({ status: 'invalid' });
			return;
		}

		const { shared } = result;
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
						This link doesn’t work
					</Title>
					<Text c="dimmed">It may have been cut off when it was sent. Ask the sender to share it again.</Text>
					<Anchor href="/">Go to Ever’s Invoice</Anchor>
				</Stack>
			</Paper>
		);
	}

	const { shared, blob, url } = state;
	const title = [shared.business.name, `Invoice ${shared.values.number}`].filter(Boolean).join(' · ');

	return (
		<Stack gap="md">
			<Group justify="space-between" align="center">
				<Title order={2} size="h3">
					{title}
				</Title>
				<Group gap="sm">
					<Button variant="default" component="a" href={url} target="_blank" rel="noopener">
						Open PDF
					</Button>
					<Button onClick={() => downloadBlob(blob, invoiceFileName(shared.values.number, shared.values.billTo))}>Download PDF</Button>
				</Group>
			</Group>
			<iframe src={`${url}#toolbar=0&navpanes=0`} title="Invoice" style={{ width: '100%', height: '80vh', border: 0, borderRadius: 8, background: '#fff' }} />
			<Text size="xs" c="dimmed">
				Can’t see the invoice above on your phone? Tap “Open PDF”.
			</Text>
		</Stack>
	);
};

const SharedInvoiceView = () => (
	<AppProvider>
		<SharedInvoiceContent />
	</AppProvider>
);

export default SharedInvoiceView;
