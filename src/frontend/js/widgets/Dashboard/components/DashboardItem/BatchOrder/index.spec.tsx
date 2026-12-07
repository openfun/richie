import fetchMock from 'fetch-mock';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RichieContextFactory as mockRichieContextFactory } from 'utils/test/factories/richie';
import { setupJoanieSession } from 'utils/test/wrappers/JoanieAppWrapper';
import { render } from 'utils/test/render';
import { BatchOrderReadFactory, PaymentFactory } from 'utils/test/factories/joanie';
import { BatchOrderState } from 'types/Joanie';
import { PaymentMethod } from 'components/PaymentInterfaces/types';
import { DashboardItemBatchOrder } from '.';

jest.mock('components/PaymentInterfaces');

jest.mock('utils/context', () => ({
  __esModule: true,
  default: mockRichieContextFactory({
    authentication: { backend: 'fonzie', endpoint: 'https://auth.test' },
    joanie_backend: { endpoint: 'https://joanie.endpoint' },
  }).one(),
}));

describe('<DashboardItemBatchOrder />', () => {
  setupJoanieSession();

  it('renders a batch order', async () => {
    const batchOrder = BatchOrderReadFactory().one();
    fetchMock.get(`https://joanie.endpoint/api/v1.0/batch-orders/`, [batchOrder]);
    fetchMock.get(`https://joanie.endpoint/api/v1.0/batch-orders/${batchOrder.id}/`, batchOrder);
    render(<DashboardItemBatchOrder batchOrder={batchOrder} />);
    expect(await screen.findByText(batchOrder.offering?.product.title)).toBeVisible();
  });

  it('allows to retry the payment of a batch order with a failed card payment', async () => {
    const batchOrder = BatchOrderReadFactory({
      state: BatchOrderState.FAILED_PAYMENT,
      payment_method: PaymentMethod.CARD_PAYMENT,
    }).one();
    fetchMock.get(`https://joanie.endpoint/api/v1.0/batch-orders/`, [batchOrder]);
    fetchMock.get(`https://joanie.endpoint/api/v1.0/batch-orders/${batchOrder.id}/`, batchOrder);
    render(<DashboardItemBatchOrder batchOrder={batchOrder} />);
    expect(await screen.findByText('Payment required')).toBeVisible();
    expect(screen.getByRole('button', { name: /^Pay / })).toBeVisible();
  });

  it('remounts the payment interface when retrying after a payment failure', async () => {
    const batchOrder = BatchOrderReadFactory({
      state: BatchOrderState.FAILED_PAYMENT,
      payment_method: PaymentMethod.CARD_PAYMENT,
    }).one();
    fetchMock.get(`https://joanie.endpoint/api/v1.0/batch-orders/`, [batchOrder]);
    fetchMock.get(`https://joanie.endpoint/api/v1.0/batch-orders/${batchOrder.id}/`, batchOrder);
    fetchMock.post(
      `https://joanie.endpoint/api/v1.0/batch-orders/${batchOrder.id}/submit-for-payment/`,
      PaymentFactory().one(),
    );
    const user = userEvent.setup();
    render(<DashboardItemBatchOrder batchOrder={batchOrder} />);

    await user.click(await screen.findByRole('button', { name: /^Pay / }));
    await user.click(screen.getByTestId('order-payment-retry-modal-submit-button'));
    await user.click(await screen.findByTestId('payment-failure'));

    // The failed interface is unmounted, otherwise a retry would never start a new payment.
    expect(screen.queryByText('Payment interface component')).not.toBeInTheDocument();
    expect(screen.getByText(/An error occurred during the payment process/)).toBeInTheDocument();

    await user.click(screen.getByTestId('order-payment-retry-modal-submit-button'));
    expect(await screen.findByText('Payment interface component')).toBeInTheDocument();
  });
});
