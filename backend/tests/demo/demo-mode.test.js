/* eslint-env jest */
// eslint-disable-next-line node/no-unpublished-require
const request = require('supertest');

describe('Offline In-Memory Demo Mode (HTTP API)', () => {
  let app;
  let guestToken;
  let adminToken;
  let sampleRoomId;
  let createdBookingId;

  beforeAll(() => {
    jest.resetModules();
    process.env.DEMO_MODE = 'true';
    // eslint-disable-next-line global-require
    app = require('../../src/app');
  });

  afterAll(() => {
    delete process.env.DEMO_MODE;
  });

  test('lists all 13 seeded demo rooms and featured rooms without MongoDB', async () => {
    const allRes = await request(app).get('/api/v1/all-rooms-list');
    expect(allRes.statusCode).toBe(200);
    expect(allRes.body.result.data.rows.length).toBe(13);

    const featuredRes = await request(app).get('/api/v1/featured-rooms-list');
    expect(featuredRes.statusCode).toBe(200);
    expect(featuredRes.body.result.data.rows.length).toBe(3);

    sampleRoomId = allRes.body.result.data.rows[0].id;

    const detailRes = await request(app).get('/api/v1/get-room-by-id-or-slug-name/double-deluxe');
    expect(detailRes.statusCode).toBe(200);
    expect(detailRes.body.result.data.room_slug).toBe('double-deluxe');

    const reviewsRes = await request(app).get(`/api/v1/get-room-reviews-list/${detailRes.body.result.data.id}`);
    expect(reviewsRes.statusCode).toBe(200);
    const ratings = reviewsRes.body.result.data.rows.map((r) => r.rating);
    expect(ratings.some((r) => r >= 4)).toBe(true);
    expect(ratings.some((r) => r <= 2)).toBe(true);
  });

  test('logs in demo guest, places a booking, rejects overlapping dates, and cancels', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'user@demo.com', password: 'Demo@123' });
    expect(loginRes.statusCode).toBe(200);
    guestToken = loginRes.body.access_token;
    expect(guestToken).toBeTruthy();

    const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const bookRes = await request(app)
      .post(`/api/v1/placed-booking-order/${sampleRoomId}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ booking_dates: [futureDate] });

    expect(bookRes.statusCode).toBe(201);
    expect(bookRes.body.result.data.booking_status).toBe('pending');
    createdBookingId = bookRes.body.result.data._id;

    const overlapRes = await request(app)
      .post(`/api/v1/placed-booking-order/${sampleRoomId}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ booking_dates: [futureDate] });
    expect(overlapRes.statusCode).toBe(400);

    const myBookingsRes = await request(app)
      .get('/api/v1/get-user-booking-orders')
      .set('Authorization', `Bearer ${guestToken}`);
    expect(myBookingsRes.statusCode).toBe(200);
    expect(myBookingsRes.body.result.data.rows.some((r) => r.id === createdBookingId)).toBe(true);

    const cancelRes = await request(app)
      .put(`/api/v1/cancel-booking-order/${createdBookingId}`)
      .set('Authorization', `Bearer ${guestToken}`);
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.body.result.data.booking_status).toBe('cancel');
  });

  test('logs in demo admin and retrieves dashboard stats', async () => {
    const adminLoginRes = await request(app)
      .post('/api/v1/auth/login?loginType=admin')
      .send({ email: 'admin@demo.com', password: 'Demo@123' });
    expect(adminLoginRes.statusCode).toBe(200);
    adminToken = adminLoginRes.body.access_token;

    const dashRes = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.result.data.rooms_info.total_rooms).toBe(13);
  });
});
