/* eslint-env jest */
const {
  NotificationService,
  InMemoryNotificationChannel
} = require('../../src/services/notification.service');

describe('NotificationService', () => {
  test('dispatches events through the injected notification channel', async () => {
    const channel = new InMemoryNotificationChannel();
    const service = new NotificationService({ channel });

    await service.send({
      type: 'reservation.confirmed',
      recipient: 'guest-1',
      payload: { reservationId: 'res-1' }
    });

    expect(channel.sentEvents).toHaveLength(1);
    expect(channel.sentEvents[0].type).toBe('reservation.confirmed');
    expect(channel.sentEvents[0].recipient).toBe('guest-1');
  });

  test('rejects events without a type', async () => {
    const service = new NotificationService();
    await expect(service.send({})).rejects.toThrow('type');
  });
});
