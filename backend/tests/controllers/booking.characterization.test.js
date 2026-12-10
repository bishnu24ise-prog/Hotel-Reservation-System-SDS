/* eslint-env jest */
const mockRoomModel = {
  findById: jest.fn()
};
const mockBookingModel = {
  find: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn()
};

jest.mock('../../src/models/room.model', () => mockRoomModel);
jest.mock('../../src/models/booking.model', () => mockBookingModel);

const bookingController = require('../../src/controllers/booking.controllers');

const makeChainableBookingQuery = (result) => {
  const query = {
    populate: jest.fn(() => query),
    sort: jest.fn(() => query),
    skip: jest.fn(() => query),
    limit: jest.fn(() => query),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
  };
  return query;
};

const makeRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe('Booking Controllers Characterization', () => {
  beforeEach(() => {
    process.env.APP_BASE_URL = 'http://localhost:5000';
    jest.clearAllMocks();
  });

  test('placedBookingOrder validates id, room availability, and creates pending booking', async () => {
    const resInvalid = makeRes();
    await bookingController.placedBookingOrder({
      params: { id: 'bad-id' },
      body: { booking_dates: ['2026-12-20'] },
      user: { id: 'u1' }
    }, resInvalid);
    expect(resInvalid.status).toHaveBeenCalledWith(400);

    mockRoomModel.findById.mockResolvedValue({ _id: '507f1f77bcf86cd799439011', room_status: 'unavailable' });
    const resUnavailable = makeRes();
    await bookingController.placedBookingOrder({
      params: { id: '507f1f77bcf86cd799439011' },
      body: { booking_dates: ['2026-12-20'] },
      user: { id: 'u1' }
    }, resUnavailable);
    expect(resUnavailable.status).toHaveBeenCalledWith(400);

    // Intentional Stage E2b behaviour change: room_status 'booked' no longer blocks non-overlapping dates.
    mockRoomModel.findById.mockResolvedValue({ _id: '507f1f77bcf86cd799439011', room_status: 'booked' });
    mockBookingModel.find.mockResolvedValue([]);
    mockBookingModel.create.mockResolvedValueOnce({
      _id: '507f1f77bcf86cd799439022',
      room_id: '507f1f77bcf86cd799439011',
      booking_dates: ['2026-12-20'],
      booking_status: 'pending',
      booking_by: 'u1'
    });
    const resOk = makeRes();
    await bookingController.placedBookingOrder({
      params: { id: '507f1f77bcf86cd799439011' },
      body: { booking_dates: ['2026-12-20'] },
      user: { id: 'u1' }
    }, resOk);
    expect(resOk.status).toHaveBeenCalledWith(201);
    expect(resOk.json.mock.calls[0][0].result_code).toBe(0);
    expect(resOk.json.mock.calls[0][0].result.data.booking_status).toBe('pending');
  });

  test('getBookingOrderByUserId returns 404 when empty and 200 with mapped rows', async () => {
    mockBookingModel.find.mockImplementationOnce(() => makeChainableBookingQuery([]));
    const resEmpty = makeRes();
    await bookingController.getBookingOrderByUserId({ user: { id: 'u1' }, query: {} }, resEmpty);
    expect(resEmpty.status).toHaveBeenCalledWith(404);

    const populatedDoc = {
      id: 'b1',
      booking_dates: ['2026-12-20'],
      booking_status: 'pending',
      reviews: null,
      booking_by: { _id: 'u1', userName: 'ansika', avatar: '/avatar.png' },
      room_id: {
        _id: 'r1',
        room_name: 'Ocean',
        room_status: 'available',
        room_images: [{ url: '/uploads/rooms/1.jpg' }]
      },
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-01T00:00:00Z')
    };
    mockBookingModel.find.mockImplementation(() => makeChainableBookingQuery([populatedDoc]));
    const resOk = makeRes();
    await bookingController.getBookingOrderByUserId({ user: { id: 'u1' }, query: { page: '1', limit: '10' } }, resOk);
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json.mock.calls[0][0].result.data.rows[0].room.room_status).toBe('available');
  });

  test('cancelSelfBookingOrder enforces pending status and updates to cancel', async () => {
    mockBookingModel.findOne.mockResolvedValueOnce({ booking_status: 'approved' });
    const resBad = makeRes();
    await bookingController.cancelSelfBookingOrder({
      params: { id: '507f1f77bcf86cd799439022' },
      user: { id: 'u1' }
    }, resBad);
    expect(resBad.status).toHaveBeenCalledWith(400);

    const save = jest.fn().mockResolvedValue(true);
    mockBookingModel.findOne.mockResolvedValueOnce({ booking_status: 'pending', save });
    const resOk = makeRes();
    await bookingController.cancelSelfBookingOrder({
      params: { id: '507f1f77bcf86cd799439022' },
      user: { id: 'u1' }
    }, resOk);
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(save).toHaveBeenCalled();
  });

  test('updatedBookingOrderByAdmin approves pending future booking and sets room booked', async () => {
    const bookingSave = jest.fn().mockResolvedValue(true);
    const roomSave = jest.fn().mockResolvedValue(true);
    mockBookingModel.findOne.mockResolvedValueOnce({
      room_id: '507f1f77bcf86cd799439011',
      booking_status: 'pending',
      booking_dates: ['2099-12-20'],
      save: bookingSave
    });
    mockRoomModel.findById.mockResolvedValueOnce({
      room_status: 'available',
      save: roomSave
    });

    const resOk = makeRes();
    await bookingController.updatedBookingOrderByAdmin({
      params: { id: '507f1f77bcf86cd799439022' },
      body: { booking_status: 'approved' }
    }, resOk);

    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(bookingSave).toHaveBeenCalled();
    expect(roomSave).toHaveBeenCalled();
  });

  test('placedBookingOrder rejects overlapping active bookings', async () => {
    mockRoomModel.findById.mockResolvedValue({ _id: '507f1f77bcf86cd799439011', room_status: 'booked' });
    mockBookingModel.find.mockResolvedValue([
      {
        _id: 'existing-1',
        room_id: '507f1f77bcf86cd799439011',
        booking_by: 'u2',
        booking_dates: ['2026-12-09', '2026-12-10'],
        booking_status: 'approved'
      }
    ]);

    const resOverlap = makeRes();
    await bookingController.placedBookingOrder({
      params: { id: '507f1f77bcf86cd799439011' },
      body: { booking_dates: ['2026-12-10', '2026-12-11'] },
      user: { id: 'u1' }
    }, resOverlap);

    expect(resOverlap.status).toHaveBeenCalledWith(400);
  });

  test('placedBookingOrder allows back-to-back stays (checkout on 10th, check-in on 10th)', async () => {
    mockRoomModel.findById.mockResolvedValue({ _id: '507f1f77bcf86cd799439011', room_status: 'booked' });
    // Existing booking for nights of Dec 8 & Dec 9 -> half-open [Dec 8, Dec 10), checkout on Dec 10
    mockBookingModel.find.mockResolvedValue([
      {
        _id: 'existing-1',
        room_id: '507f1f77bcf86cd799439011',
        booking_by: 'u2',
        booking_dates: ['2026-12-08', '2026-12-09'],
        booking_status: 'approved'
      }
    ]);
    mockBookingModel.create.mockResolvedValueOnce({
      _id: '507f1f77bcf86cd799439033',
      room_id: '507f1f77bcf86cd799439011',
      booking_dates: ['2026-12-10', '2026-12-11'],
      booking_status: 'pending',
      booking_by: 'u1'
    });

    const resBackToBack = makeRes();
    await bookingController.placedBookingOrder({
      params: { id: '507f1f77bcf86cd799439011' },
      body: { booking_dates: ['2026-12-10', '2026-12-11'] },
      user: { id: 'u1' }
    }, resBackToBack);

    expect(resBackToBack.status).toHaveBeenCalledWith(201);
  });

  test('placedBookingOrder ignores cancelled bookings when checking availability', async () => {
    mockRoomModel.findById.mockResolvedValue({ _id: '507f1f77bcf86cd799439011', room_status: 'available' });
    mockBookingModel.find.mockResolvedValue([
      {
        _id: 'cancelled-1',
        room_id: '507f1f77bcf86cd799439011',
        booking_by: 'u2',
        booking_dates: ['2026-12-10', '2026-12-11'],
        booking_status: 'cancel'
      }
    ]);
    mockBookingModel.create.mockResolvedValueOnce({
      _id: '507f1f77bcf86cd799439044',
      room_id: '507f1f77bcf86cd799439011',
      booking_dates: ['2026-12-10', '2026-12-11'],
      booking_status: 'pending',
      booking_by: 'u1'
    });

    const resCancelled = makeRes();
    await bookingController.placedBookingOrder({
      params: { id: '507f1f77bcf86cd799439011' },
      body: { booking_dates: ['2026-12-10', '2026-12-11'] },
      user: { id: 'u1' }
    }, resCancelled);

    expect(resCancelled.status).toHaveBeenCalledWith(201);
  });
});
