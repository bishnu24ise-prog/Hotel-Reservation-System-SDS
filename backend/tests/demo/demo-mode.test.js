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
    expect(reviewsRes.body.result.data.total_page).toBe(1);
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

  test('allows guest to submit and edit a review and update profile', async () => {
    const bookingsRes = await request(app)
      .get('/api/v1/get-user-booking-orders')
      .set('Authorization', `Bearer ${guestToken}`);
    const inReviewsBooking = bookingsRes.body.result.data.rows.find((r) => r.booking_status === 'in-reviews');
    expect(inReviewsBooking).toBeTruthy();

    const addReviewRes = await request(app)
      .post(`/api/v1/room-review-add/${inReviewsBooking.id}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ rating: 4, message: 'Comfortable stay overall!' });
    expect(addReviewRes.statusCode).toBe(201);
    const createdReviewId = addReviewRes.body.result.data._id;

    const editReviewRes = await request(app)
      .put(`/api/v1/edit-room-review/${createdReviewId}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ rating: 5, message: 'Updated: spotless room and friendly staff!' });
    expect(editReviewRes.statusCode).toBe(200);
    expect(editReviewRes.body.result.data.rating).toBe(5);

    const profileRes = await request(app)
      .get('/api/v1/get-user')
      .set('Authorization', `Bearer ${guestToken}`);
    expect(profileRes.statusCode).toBe(200);
    expect(profileRes.body.result.data.email).toBe('user@demo.com');
  });

  test('registers a new user and logs in, and admin approves a booking', async () => {
    const regRes = await request(app)
      .post('/api/v1/auth/registration')
      .send({
        userName: 'newguest',
        fullName: 'New Guest',
        email: 'newguest@demo.com',
        phone: '01799999999',
        dob: '1999-04-12',
        gender: 'female',
        address: '45 Beach Road',
        password: 'Password@123'
      });
    expect(regRes.statusCode).toBe(201);

    const newLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'newguest@demo.com', password: 'Password@123' });
    expect(newLoginRes.statusCode).toBe(200);
    const newToken = newLoginRes.body.access_token;

    const dateA = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const dateB = new Date(Date.now() + 12 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const bookA = await request(app)
      .post(`/api/v1/placed-booking-order/${sampleRoomId}`)
      .set('Authorization', `Bearer ${newToken}`)
      .send({ booking_dates: [dateA] });
    expect(bookA.statusCode).toBe(201);

    const adminLoginRes = await request(app)
      .post('/api/v1/auth/login?loginType=admin')
      .send({ email: 'admin@demo.com', password: 'Demo@123' });
    expect(adminLoginRes.statusCode).toBe(200);
    adminToken = adminLoginRes.body.access_token;

    const approveRes = await request(app)
      .put(`/api/v1/updated-booking-order/${bookA.body.result.data._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ booking_status: 'approved' });
    expect(approveRes.statusCode).toBe(200);

    // Non-overlapping date on the same room still succeeds after approval!
    const bookB = await request(app)
      .post(`/api/v1/placed-booking-order/${sampleRoomId}`)
      .set('Authorization', `Bearer ${newToken}`)
      .send({ booking_dates: [dateB] });
    expect(bookB.statusCode).toBe(201);

    const dashRes = await request(app)
      .get('/api/v1/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.statusCode).toBe(200);
    expect(dashRes.body.result.data.rooms_info.total_rooms).toBe(13);

    const usersRes = await request(app)
      .get('/api/v1/all-users-list?keyword=Demo&limit=10&page=1&sort=desc')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(usersRes.statusCode).toBe(200);
    expect(usersRes.body.result.data.rows.length).toBeGreaterThanOrEqual(2);
    expect(usersRes.body.result.data.total_page).toBe(1);
  });

  test('supports pricing quote, instant MockPaymentGateway pay_now, modify dates, and staff check-in/check-out', async () => {
    const d1 = new Date(Date.now() + 22 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const d2 = new Date(Date.now() + 23 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const d3 = new Date(Date.now() + 26 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const quoteRes = await request(app)
      .post(`/api/v1/pricing-quote/${sampleRoomId}`)
      .send({ booking_dates: [d1, d2] });
    expect(quoteRes.statusCode).toBe(200);
    expect(quoteRes.body.result.data.nights).toBe(2);
    expect(quoteRes.body.result.data.tax_rate).toBe(0.12);
    expect(quoteRes.body.result.data.check_in_time).toBe('14:00');
    expect(quoteRes.body.result.data.available).toBe(true);

    const paidBookRes = await request(app)
      .post(`/api/v1/placed-booking-order/${sampleRoomId}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ booking_dates: [d1, d2], pay_now: true });
    expect(paidBookRes.statusCode).toBe(201);
    expect(paidBookRes.body.result.data.booking_status).toBe('approved');
    expect(paidBookRes.body.result.data.payment.provider).toBe('mock');
    expect(paidBookRes.body.result.data.invoice.status).toBe('paid');

    const bookingId = paidBookRes.body.result.data._id;
    const modRes = await request(app)
      .put(`/api/v1/modify-booking-order/${bookingId}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ booking_dates: [d3] });
    expect(modRes.statusCode).toBe(200);

    const staffLoginRes = await request(app)
      .post('/api/v1/auth/login?loginType=staff')
      .send({ email: 'staff@demo.com', password: 'Demo@123' });
    expect(staffLoginRes.statusCode).toBe(200);
    const staffToken = staffLoginRes.body.access_token;

    const checkInRes = await request(app)
      .put(`/api/v1/updated-booking-order/${bookingId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ booking_status: 'checked-in' });
    expect(checkInRes.statusCode).toBe(200);
    expect(checkInRes.body.result.data.booking_status).toBe('checked-in');

    const checkOutRes = await request(app)
      .put(`/api/v1/updated-booking-order/${bookingId}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ booking_status: 'checked-out' });
    expect(checkOutRes.statusCode).toBe(200);
    expect(checkOutRes.body.result.data.booking_status).toBe('checked-out');
  });

  test('seedMongoIfEmpty seeds empty MongoDB collections and skips non-empty ones', async () => {
    // eslint-disable-next-line global-require
    const mongoose = require('mongoose');
    // eslint-disable-next-line global-require
    const { seedMongoIfEmpty } = require('../../src/demo/seed-data');

    const inserted = {
      users: [], rooms: [], reviews: [], bookings: []
    };
    const fakeModel = (key, count = 0) => ({
      countDocuments: jest.fn(async () => count),
      find: jest.fn(() => ({ lean: jest.fn(async () => []) })),
      collection: {
        insertMany: jest.fn(async (docs) => {
          inserted[key].push(...docs);
        })
      }
    });

    await seedMongoIfEmpty({
      mongoose,
      User: fakeModel('users', 0),
      Room: fakeModel('rooms', 0),
      Booking: fakeModel('bookings', 0),
      Review: fakeModel('reviews', 0)
    });

    expect(inserted.rooms.length).toBe(13);
    expect(inserted.users.length).toBe(7);
    expect(inserted.reviews.length).toBeGreaterThan(20);
    expect(inserted.bookings.length).toBeGreaterThan(20);

    const populatedRoom = fakeModel('rooms', 5);
    await seedMongoIfEmpty({
      mongoose,
      User: fakeModel('users', 2),
      Room: populatedRoom,
      Booking: fakeModel('bookings', 1),
      Review: fakeModel('reviews', 1)
    });
    expect(populatedRoom.collection.insertMany).not.toHaveBeenCalled();
  });
});
