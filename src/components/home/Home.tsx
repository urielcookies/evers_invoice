import { Stack } from '@mantine/core';
import AppProvider from '../app/AppProvider';
import { ContextDialog } from '../context/ContextButton';
import InvoiceForm from '../invoice/InvoiceForm';

const Home = () => (
	<AppProvider>
		<Stack gap="xl">
			<ContextDialog fullWidth />
			<InvoiceForm />
		</Stack>
	</AppProvider>
);

export default Home;
