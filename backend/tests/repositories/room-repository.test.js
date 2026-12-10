/* eslint-env jest */
const { RoomRepository } = require('../../src/repositories/room.repository');
const { Room } = require('../../src/domain/room.entity');
const { Money } = require('../../src/shared/money');

describe('RoomRepository', () => {
  const sampleDoc = {
    _id: 'room-101',
    room_name: 'Ocean Suite',
    room_slug: 'ocean-suite',
    room_type: 'couple',
    room_price: 250,
    room_size: 420,
    room_capacity: 2,
    allow_pets: false,
    provide_breakfast: true,
    featured_room: true,
    room_description: 'Sea facing suite',
    extra_facilities: ['WiFi'],
    room_images: [{ url: '/uploads/rooms/1.jpg' }],
    room_status: 'available'
  };

  test('findById maps Mongoose document to Room entity', async () => {
    const mockModel = { findById: jest.fn().mockResolvedValue(sampleDoc) };
    const repo = new RoomRepository({ model: mockModel, currency: 'USD' });

    const room = await repo.findById('room-101');
    expect(mockModel.findById).toHaveBeenCalledWith('room-101');
    expect(room).toBeInstanceOf(Room);
    expect(room.id).toBe('room-101');
    expect(room.pricePerNight.equals(Money.of(250, 'USD'))).toBe(true);
    expect(room.images).toEqual(['/uploads/rooms/1.jpg']);
  });

  test('search(criteria) builds unified Mongo query and maps results', async () => {
    const mockModel = { find: jest.fn().mockResolvedValue([sampleDoc]) };
    const repo = new RoomRepository({ model: mockModel });

    const results = await repo.search({
      type: 'couple',
      maxPrice: 300,
      minCapacity: 2,
      featured: true,
      keyword: 'Ocean'
    });

    expect(mockModel.find).toHaveBeenCalledWith({
      room_type: 'couple',
      room_price: { $lte: 300 },
      room_capacity: { $gte: 2 },
      featured_room: true,
      room_name: { $regex: 'Ocean', $options: 'i' }
    });
    expect(results).toHaveLength(1);
    expect(results[0]).toBeInstanceOf(Room);
  });

  test('save() creates new room or updates existing room and deleteById() removes it', async () => {
    const mockModel = {
      create: jest.fn().mockResolvedValue(sampleDoc),
      findByIdAndUpdate: jest.fn().mockResolvedValue(sampleDoc),
      findByIdAndDelete: jest.fn().mockResolvedValue(sampleDoc)
    };
    const repo = new RoomRepository({ model: mockModel });

    const newRoom = new Room({
      name: 'Ocean Suite',
      slug: 'ocean-suite',
      type: 'couple',
      pricePerNight: 250,
      capacity: 2
    });
    await repo.save(newRoom);
    expect(mockModel.create).toHaveBeenCalledTimes(1);

    const existingRoom = new Room({
      id: 'room-101',
      name: 'Ocean Suite',
      slug: 'ocean-suite',
      type: 'couple',
      pricePerNight: 275,
      capacity: 2
    });
    await repo.save(existingRoom);
    expect(mockModel.findByIdAndUpdate).toHaveBeenCalledWith(
      'room-101',
      expect.objectContaining({ room_price: 275 }),
      { new: true, runValidators: true }
    );

    expect(await repo.deleteById('room-101')).toBe(true);
  });
});
