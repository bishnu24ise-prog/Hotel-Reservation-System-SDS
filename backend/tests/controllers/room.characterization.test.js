/* eslint-env jest */
const fs = require('fs');

const mockRoomModel = {
  find: jest.fn(),
  findById: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn()
};

jest.mock('../../src/models/room.model', () => mockRoomModel);
jest.mock('fs', () => ({
  unlink: jest.fn((filePath, cb) => {
    if (cb) cb(null);
  })
}));
jest.mock('../../src/middleware/winston.logger', () => ({
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn()
}));

const roomController = require('../../src/controllers/room.controllers');

const makeChainableQuery = (result) => {
  const query = {
    find: jest.fn(() => query),
    sort: jest.fn(() => query),
    skip: jest.fn(() => query),
    limit: jest.fn(() => query),
    populate: jest.fn(() => Promise.resolve(result)),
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

const sampleRoomDoc = {
  _id: '507f1f77bcf86cd799439011',
  room_name: 'Ocean Breeze',
  room_slug: 'ocean-breeze',
  room_type: 'couple',
  room_price: 220,
  room_size: 380,
  room_capacity: 2,
  allow_pets: false,
  provide_breakfast: true,
  featured_room: true,
  room_description: 'Ocean view room',
  room_status: 'available',
  extra_facilities: ['WiFi'],
  room_images: [{ url: '/uploads/rooms/ocean.jpg' }],
  created_by: {
    _id: '507f1f77bcf86cd799439099',
    userName: 'admin',
    fullName: 'Admin User',
    email: 'admin@example.com',
    phone: '1234567890',
    avatar: '/avatar.png',
    gender: 'male',
    dob: '1990-01-01',
    address: 'Bengaluru',
    role: 'admin',
    verified: true,
    status: 'login',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z')
  },
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z')
};

describe('Room Controllers Characterization', () => {
  beforeEach(() => {
    process.env.APP_BASE_URL = 'http://localhost:5000';
    jest.clearAllMocks();
  });

  test('getRoomsList returns 200 with pagination and APP_BASE_URL image URLs', async () => {
    mockRoomModel.find.mockImplementation(() => makeChainableQuery([sampleRoomDoc]));
    const req = { query: { page: '1', limit: '10' } };
    const res = makeRes();

    await roomController.getRoomsList(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.result_code).toBe(0);
    expect(body.result.message).toBe('Rooms list data found successful');
    expect(body.result.data.total_rows).toBe(1);
    expect(body.result.data.current_page).toBe(1);
    expect(body.result.data.rows[0].room_status).toBe('available');
    expect(body.result.data.rows[0].room_images[0].url).toBe('http://localhost:5000/uploads/rooms/ocean.jpg');
  });

  test('getFeaturedRoomsList returns 200 with featured rooms', async () => {
    mockRoomModel.find.mockImplementation(() => makeChainableQuery([sampleRoomDoc]));
    const req = { query: { page: '1', limit: '5' } };
    const res = makeRes();

    await roomController.getFeaturedRoomsList(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    const body = res.json.mock.calls[0][0];
    expect(body.result_code).toBe(0);
    expect(body.result.message).toBe('Featured rooms list data found successful');
    expect(body.result.data.rows).toHaveLength(1);
  });

  test('getRoomByIdOrSlugName returns 200 for valid room and 404 when missing', async () => {
    mockRoomModel.findById.mockImplementation(() => makeChainableQuery(sampleRoomDoc));
    const resOk = makeRes();
    await roomController.getRoomByIdOrSlugName({ params: { id: '507f1f77bcf86cd799439011' } }, resOk);
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json.mock.calls[0][0].result.data.room_slug).toBe('ocean-breeze');

    mockRoomModel.findOne.mockImplementation(() => makeChainableQuery(null));
    mockRoomModel.find.mockImplementation(() => makeChainableQuery([]));
    const resMissing = makeRes();
    await roomController.getRoomByIdOrSlugName({ params: { id: 'missing-slug' } }, resMissing);
    expect(resMissing.status).toHaveBeenCalledWith(404);
    expect(resMissing.json.mock.calls[0][0].result_code).toBe(4);
  });

  test('createRoom returns 400 with file cleanup on missing field, 409 on duplicate, 201 on success', async () => {
    const resBad = makeRes();
    await roomController.createRoom({
      body: { room_slug: 's' },
      files: [{ filename: 'temp.jpg' }],
      user: { id: 'u1' }
    }, resBad);
    expect(resBad.status).toHaveBeenCalledWith(400);
    expect(fs.unlink).toHaveBeenCalled();

    mockRoomModel.findOne.mockResolvedValueOnce(sampleRoomDoc);
    mockRoomModel.find.mockImplementation(() => makeChainableQuery([sampleRoomDoc]));
    const resDup = makeRes();
    await roomController.createRoom({
      body: {
        room_name: 'Ocean Breeze',
        room_slug: 'ocean-breeze',
        room_type: 'couple',
        room_price: 220,
        room_size: 380,
        room_capacity: 2,
        room_description: 'Desc',
        extra_facilities: ['WiFi']
      },
      files: [{ filename: 'temp.jpg' }],
      user: { id: 'u1' }
    }, resDup);
    expect(resDup.status).toHaveBeenCalledWith(409);

    mockRoomModel.findOne.mockResolvedValue(null);
    mockRoomModel.find.mockImplementation(() => makeChainableQuery([]));
    mockRoomModel.create.mockResolvedValue(sampleRoomDoc);
    const resOk = makeRes();
    await roomController.createRoom({
      body: {
        room_name: 'Ocean Breeze',
        room_slug: 'ocean-breeze',
        room_type: 'couple',
        room_price: 220,
        room_size: 380,
        room_capacity: 2,
        room_description: 'Desc',
        extra_facilities: ['WiFi']
      },
      files: [{ filename: 'ocean.jpg' }],
      user: { id: 'u1' }
    }, resOk);
    expect(resOk.status).toHaveBeenCalledWith(201);
    expect(resOk.json.mock.calls[0][0].result.message).toBe('New room create successful');
  });

  test('editRoomByAdmin returns 404 when missing and 201 on update', async () => {
    mockRoomModel.findById.mockResolvedValueOnce(null);
    const resMissing = makeRes();
    await roomController.editRoomByAdmin({
      params: { id: '507f1f77bcf86cd799439011' },
      body: {
        room_name: 'Ocean Breeze',
        room_slug: 'ocean-breeze',
        room_type: 'couple',
        room_price: 250,
        room_size: 380,
        room_capacity: 2,
        room_description: 'Updated',
        extra_facilities: ['WiFi']
      },
      files: [{ filename: 'ocean2.jpg' }]
    }, resMissing);
    expect(resMissing.status).toHaveBeenCalledWith(404);

    mockRoomModel.findById.mockResolvedValue(sampleRoomDoc);
    mockRoomModel.findByIdAndUpdate.mockResolvedValue({ ...sampleRoomDoc, room_price: 250 });
    const resOk = makeRes();
    await roomController.editRoomByAdmin({
      params: { id: '507f1f77bcf86cd799439011' },
      body: {
        room_name: 'Ocean Breeze',
        room_slug: 'ocean-breeze',
        room_type: 'couple',
        room_price: 250,
        room_size: 380,
        room_capacity: 2,
        room_description: 'Updated',
        extra_facilities: ['WiFi']
      },
      files: [{ filename: 'ocean2.jpg' }]
    }, resOk);
    expect(resOk.status).toHaveBeenCalledWith(201);
    expect(resOk.json.mock.calls[0][0].result.message).toBe('New room updated successful');
  });

  test('deleteRoomById returns 404 when missing and 200 on delete', async () => {
    mockRoomModel.findById.mockResolvedValueOnce(null);
    const resMissing = makeRes();
    await roomController.deleteRoomById({ params: { id: '507f1f77bcf86cd799439011' } }, resMissing);
    expect(resMissing.status).toHaveBeenCalledWith(404);

    mockRoomModel.findById.mockResolvedValueOnce(sampleRoomDoc);
    mockRoomModel.findByIdAndDelete.mockResolvedValueOnce(sampleRoomDoc);
    const resOk = makeRes();
    await roomController.deleteRoomById({ params: { id: '507f1f77bcf86cd799439011' } }, resOk);
    expect(resOk.status).toHaveBeenCalledWith(200);
    expect(resOk.json.mock.calls[0][0].result.message).toBe('Room delete form database successful');
  });
});
