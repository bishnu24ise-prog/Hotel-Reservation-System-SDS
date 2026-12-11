/**
 * Seeds the in-memory demo store with the 13 sample rooms from
 * `docs/db-backup-7-22-2023/rooms.json`, demo Guest & Admin accounts,
 * realistic positive and negative reviews across all rooms, and sample bookings.
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { createDemoStore } = require('./in-memory-store');

const DEMO_ADMIN_ID = '64b8734343f461a0427720ce';
const DEMO_STAFF_ID = '64b8734343f461a0427720d0';
const DEMO_USER_ID = '64b8734343f461a0427720cf';
const DEMO_GUEST_2_ID = '64b8734343f461a0427720d1';
const DEMO_GUEST_3_ID = '64b8734343f461a0427720d2';
const DEMO_GUEST_4_ID = '64b8734343f461a0427720d3';
const DEMO_GUEST_5_ID = '64b8734343f461a0427720d4';

const makeHexId = (prefix, index) => `${prefix}${String(index).padStart(24 - prefix.length, '0')}`;

const unwrapExtendedJson = (value) => {
  if (Array.isArray(value)) return value.map(unwrapExtendedJson);
  if (value && typeof value === 'object') {
    if ('$oid' in value) return String(value.$oid);
    if ('$date' in value) {
      const rawDate = value.$date && typeof value.$date === 'object' && '$numberLong' in value.$date
        ? Number(value.$date.$numberLong)
        : value.$date;
      return new Date(rawDate);
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = unwrapExtendedJson(v);
    }
    return out;
  }
  return value;
};

const loadBackupRooms = () => {
  const roomsPath = path.resolve(__dirname, '../../docs/db-backup-7-22-2023/rooms.json');
  if (!fs.existsSync(roomsPath)) {
    return [];
  }
  const parsed = JSON.parse(fs.readFileSync(roomsPath, 'utf8'));
  return parsed.map((room) => {
    const plain = unwrapExtendedJson(room);
    return {
      ...plain,
      room_status: plain.room_status || 'available'
    };
  });
};

const DEMO_REVIEWS_BY_SLUG = {
  'double-deluxe': [
    {
      userId: DEMO_USER_ID,
      rating: 5,
      message: 'Amazing oceanfront room, spotless amenities, and smooth check-in!'
    },
    {
      userId: DEMO_GUEST_2_ID,
      rating: 4,
      message: 'Great balcony view and comfortable king bed; breakfast buffet was solid.'
    },
    {
      userId: DEMO_GUEST_3_ID,
      rating: 2,
      message: 'AC unit rattled through the night and hallway noise carried into the room.'
    },
    {
      userId: DEMO_GUEST_4_ID,
      rating: 1,
      message: 'Check-in took 40 minutes and hot water pressure was very weak in the morning.'
    }
  ],
  'family-deluxe': [
    {
      userId: DEMO_GUEST_2_ID,
      rating: 5,
      message: 'Plenty of space for four of us, kids loved the extra lounge area and breakfast.'
    },
    {
      userId: DEMO_GUEST_5_ID,
      rating: 2,
      message: 'Wi-Fi dropped repeatedly in the back bedroom and towels were slow to arrive.'
    },
    {
      userId: DEMO_GUEST_4_ID,
      rating: 4,
      message: 'Clean family suite close to the pool, though slightly pricey on weekends.'
    }
  ],
  'presidential-deluxe': [
    {
      userId: DEMO_GUEST_3_ID,
      rating: 5,
      message: 'Exceptional luxury suite with panoramic sea views and attentive room service.'
    },
    {
      userId: DEMO_USER_ID,
      rating: 4,
      message: 'Spacious living area and super comfortable bedding. Worth it for a special trip.'
    },
    {
      userId: DEMO_GUEST_4_ID,
      rating: 2,
      message: 'Expected faster valet and better soundproofing for the presidential tier price.'
    }
  ],
  'single-economy': [
    {
      userId: DEMO_GUEST_4_ID,
      rating: 4,
      message: 'Great budget pick for a solo overnight stay — clean sheets and quiet floor.'
    },
    {
      userId: DEMO_GUEST_5_ID,
      rating: 2,
      message: 'Very compact bathroom and no desk space for remote work.'
    }
  ],
  'single-basic': [
    {
      userId: DEMO_GUEST_2_ID,
      rating: 4,
      message: 'Simple, tidy room that matched the photos accurately.'
    },
    {
      userId: DEMO_GUEST_3_ID,
      rating: 1,
      message: 'Room smelled faintly of damp carpet and the window faced a brick wall.'
    }
  ],
  'single-standard': [
    {
      userId: DEMO_GUEST_5_ID,
      rating: 5,
      message: 'Cozy and well-lit with fast Wi-Fi and reliable air conditioning.'
    },
    {
      userId: DEMO_GUEST_4_ID,
      rating: 2,
      message: 'Curtains did not block early morning sunlight and pillows were too flat.'
    }
  ],
  'single-deluxe': [
    {
      userId: DEMO_GUEST_3_ID,
      rating: 5,
      message: 'Best single room in the resort — modern interior and plush mattress.'
    },
    {
      userId: DEMO_GUEST_2_ID,
      rating: 3,
      message: 'Nice decor overall, but minibar prices were steep and TV remote was sluggish.'
    }
  ],
  'double-economy': [
    {
      userId: DEMO_GUEST_4_ID,
      rating: 4,
      message: 'Affordable option for two with clean linens and friendly housekeeping.'
    },
    {
      userId: DEMO_GUEST_5_ID,
      rating: 2,
      message: 'Street traffic outside was audible late into the evening.'
    }
  ],
  'double-basic': [
    {
      userId: DEMO_GUEST_2_ID,
      rating: 4,
      message: 'Good value for a short weekend trip; quick elevator access.'
    },
    {
      userId: DEMO_GUEST_3_ID,
      rating: 1,
      message: 'Found hair in the shower drain on arrival and room service took over an hour.'
    }
  ],
  'double-standard': [
    {
      userId: DEMO_GUEST_5_ID,
      rating: 5,
      message: 'Comfortable stay with crisp bedding and great natural light.'
    },
    {
      userId: DEMO_GUEST_4_ID,
      rating: 2,
      message: 'Air conditioning struggled during midday heat and power outlets were awkwardly placed.'
    }
  ],
  'family-economy': [
    {
      userId: DEMO_GUEST_3_ID,
      rating: 4,
      message: 'Practical layout for traveling with kids without breaking the budget.'
    },
    {
      userId: DEMO_GUEST_5_ID,
      rating: 2,
      message: 'Sofa bed was creaky and we only got two bath towels for three guests.'
    }
  ],
  'family-basic': [
    {
      userId: DEMO_GUEST_2_ID,
      rating: 5,
      message: 'Warm hospitality and generous room size; breakfast was fresh.'
    },
    {
      userId: DEMO_GUEST_4_ID,
      rating: 2,
      message: 'Elevator wait times were long during morning checkout rush.'
    }
  ],
  'family-standard': [
    {
      userId: DEMO_GUEST_5_ID,
      rating: 4,
      message: 'Well-maintained family room with convenient beach access.'
    },
    {
      userId: DEMO_GUEST_3_ID,
      rating: 1,
      message: 'Strong chlorine smell from the nearby pool and noisy plumbing whenever neighbors showered.'
    }
  ]
};

const buildSeedDataset = () => {
  const demoPasswordHash = bcrypt.hashSync('Demo@123', 8);
  const now = new Date();

  const users = [
    {
      _id: DEMO_ADMIN_ID,
      userName: 'demo-admin',
      fullName: 'Demo Admin',
      email: 'admin@demo.com',
      phone: '01700000001',
      password: demoPasswordHash,
      avatar: '/avatar.png',
      gender: 'male',
      dob: new Date('1995-01-15'),
      address: 'Beach Resort HQ, Demo City',
      role: 'admin',
      verified: true,
      status: 'logout',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: DEMO_STAFF_ID,
      userName: 'demo-staff',
      fullName: 'Front-desk Staff',
      email: 'staff@demo.com',
      phone: '01700000009',
      password: demoPasswordHash,
      avatar: '/avatar.png',
      gender: 'female',
      dob: new Date('1996-09-10'),
      address: 'Front Desk, Cambridge City',
      role: 'staff',
      verified: true,
      status: 'logout',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: DEMO_USER_ID,
      userName: 'demo-guest',
      fullName: 'Demo Guest',
      email: 'user@demo.com',
      phone: '01700000002',
      password: demoPasswordHash,
      avatar: '/avatar.png',
      gender: 'female',
      dob: new Date('1998-05-20'),
      address: '123 Ocean View, Demo City',
      role: 'user',
      verified: true,
      status: 'logout',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: DEMO_GUEST_2_ID,
      userName: 'aarav-mehta',
      fullName: 'Aarav Mehta',
      email: 'aarav@demo.com',
      phone: '01700000003',
      password: demoPasswordHash,
      avatar: '/avatar.png',
      gender: 'male',
      dob: new Date('1994-03-11'),
      address: '42 Palm Avenue, Demo City',
      role: 'user',
      verified: true,
      status: 'logout',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: DEMO_GUEST_3_ID,
      userName: 'priya-nair',
      fullName: 'Priya Nair',
      email: 'priya@demo.com',
      phone: '01700000004',
      password: demoPasswordHash,
      avatar: '/avatar.png',
      gender: 'female',
      dob: new Date('1996-08-24'),
      address: '18 Harbor Street, Demo City',
      role: 'user',
      verified: true,
      status: 'logout',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: DEMO_GUEST_4_ID,
      userName: 'rohan-verma',
      fullName: 'Rohan Verma',
      email: 'rohan@demo.com',
      phone: '01700000005',
      password: demoPasswordHash,
      avatar: '/avatar.png',
      gender: 'male',
      dob: new Date('1992-11-05'),
      address: '7 Sunset Boulevard, Demo City',
      role: 'user',
      verified: true,
      status: 'logout',
      createdAt: now,
      updatedAt: now
    },
    {
      _id: DEMO_GUEST_5_ID,
      userName: 'sneha-kapoor',
      fullName: 'Sneha Kapoor',
      email: 'sneha@demo.com',
      phone: '01700000006',
      password: demoPasswordHash,
      avatar: '/avatar.png',
      gender: 'female',
      dob: new Date('1997-02-14'),
      address: '91 Marina Drive, Demo City',
      role: 'user',
      verified: true,
      status: 'logout',
      createdAt: now,
      updatedAt: now
    }
  ];

  const rooms = loadBackupRooms();
  const reviews = [];
  const bookings = [];

  let seq = 1;
  for (const room of rooms) {
    const entries = DEMO_REVIEWS_BY_SLUG[room.room_slug] || [];
    for (const entry of entries) {
      const bookingId = makeHexId('64bb9fe871d7beb50e2da', seq);
      const reviewId = makeHexId('64bb9fe871d7beb50e2db', seq);
      const createdAt = new Date(now.getTime() - seq * 6 * 60 * 60 * 1000);
      const pastStayDate = new Date(now.getTime() - (seq + 3) * 24 * 60 * 60 * 1000);

      reviews.push({
        _id: reviewId,
        user_id: entry.userId,
        room_id: room._id,
        booking_id: bookingId,
        rating: entry.rating,
        message: entry.message,
        createdAt,
        updatedAt: createdAt
      });

      bookings.push({
        _id: bookingId,
        room_id: room._id,
        booking_dates: [pastStayDate],
        booking_status: 'completed',
        booking_by: entry.userId,
        reviews: reviewId,
        createdAt,
        updatedAt: createdAt
      });

      seq += 1;
    }
  }

  // Also give the demo guest one completed stay ready for review (`in-reviews`)
  // and one upcoming `approved` stay ready for modify / check-in / check-out
  const singleStandard = rooms.find((room) => room.room_slug === 'single-standard') || rooms[0];
  if (singleStandard) {
    const readyBookingId = makeHexId('64bb9fe871d7beb50e2dc', 1);
    const pastDate = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
    bookings.push({
      _id: readyBookingId,
      room_id: singleStandard._id,
      booking_dates: [pastDate],
      booking_status: 'in-reviews',
      booking_by: DEMO_USER_ID,
      reviews: null,
      createdAt: now,
      updatedAt: now
    });
  }

  const familyBasic = rooms.find((room) => room.room_slug === 'family-basic') || rooms[1];
  if (familyBasic) {
    const upcomingBookingId = makeHexId('64bb9fe871d7beb50e2dc', 2);
    const futureDate = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000);
    bookings.push({
      _id: upcomingBookingId,
      room_id: familyBasic._id,
      booking_dates: [futureDate],
      booking_status: 'approved',
      booking_by: DEMO_USER_ID,
      reviews: null,
      createdAt: now,
      updatedAt: now
    });
  }

  return {
    users,
    rooms,
    reviews,
    bookings
  };
};

const seedDemoStore = (store) => {
  if (store.collections.rooms.length > 0) {
    return;
  }

  const dataset = buildSeedDataset();
  store.collections.users.push(...dataset.users);
  store.collections.rooms.push(...dataset.rooms);
  store.collections.reviews.push(...dataset.reviews);
  store.collections.bookings.push(...dataset.bookings);
};

const seedMongoIfEmpty = async ({
  mongoose, User, Room, Booking, Review, logger
}) => {
  const existingRooms = await Room.countDocuments();
  if (existingRooms > 0) {
    return;
  }

  const toOid = (val) => (val && mongoose.Types.ObjectId.isValid(val) ? new mongoose.Types.ObjectId(val) : val);
  const dataset = buildSeedDataset();

  const existingUsers = await User.find({}, { email: 1, userName: 1, phone: 1 }).lean();
  const usedEmails = new Set(existingUsers.map((u) => u.email));
  const usedUserNames = new Set(existingUsers.map((u) => u.userName));
  const usedPhones = new Set(existingUsers.map((u) => u.phone));

  const usersToInsert = dataset.users
    .filter((u) => !usedEmails.has(u.email) && !usedUserNames.has(u.userName) && !usedPhones.has(u.phone))
    .map((u) => ({ ...u, _id: toOid(u._id) }));

  if (usersToInsert.length > 0) {
    await User.collection.insertMany(usersToInsert, { ordered: false });
  }

  const roomsToInsert = dataset.rooms.map((r) => ({
    ...r,
    _id: toOid(r._id),
    created_by: toOid(r.created_by),
    room_images: (r.room_images || []).map((img) => ({
      ...img,
      _id: toOid(img._id)
    }))
  }));
  if (roomsToInsert.length > 0) {
    await Room.collection.insertMany(roomsToInsert, { ordered: false });
  }

  const existingBookings = await Booking.countDocuments();
  const existingReviews = await Review.countDocuments();
  if (existingBookings === 0 && existingReviews === 0) {
    const reviewsToInsert = dataset.reviews.map((rev) => ({
      ...rev,
      _id: toOid(rev._id),
      user_id: toOid(rev.user_id),
      room_id: toOid(rev.room_id),
      booking_id: toOid(rev.booking_id)
    }));
    const bookingsToInsert = dataset.bookings.map((b) => ({
      ...b,
      _id: toOid(b._id),
      room_id: toOid(b.room_id),
      booking_by: toOid(b.booking_by),
      reviews: b.reviews ? toOid(b.reviews) : null
    }));

    if (reviewsToInsert.length > 0) {
      await Review.collection.insertMany(reviewsToInsert, { ordered: false });
    }
    if (bookingsToInsert.length > 0) {
      await Booking.collection.insertMany(bookingsToInsert, { ordered: false });
    }
  }

  if (logger) {
    logger.info(`Auto-seeded empty MongoDB with ${roomsToInsert.length} demo rooms and mixed reviews`);
  }
};

let sharedDemoStore = null;

const getDemoStore = () => {
  if (!sharedDemoStore) {
    sharedDemoStore = createDemoStore();
    seedDemoStore(sharedDemoStore);
  }
  return sharedDemoStore;
};

module.exports = {
  DEMO_USER_ID,
  DEMO_ADMIN_ID,
  loadBackupRooms,
  buildSeedDataset,
  seedDemoStore,
  seedMongoIfEmpty,
  getDemoStore
};
