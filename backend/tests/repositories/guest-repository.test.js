/* eslint-env jest */
const { GuestRepository } = require('../../src/repositories/guest.repository');
const { Guest } = require('../../src/domain/guest.entity');

describe('GuestRepository', () => {
  const sampleDoc = {
    _id: 'user-1',
    userName: 'ansika',
    fullName: 'Ansika Singh',
    email: 'ansika@example.com',
    phone: '9999999999',
    role: 'user',
    verified: true,
    status: 'login'
  };

  test('findById and search(criteria) map documents to Guest entities', async () => {
    const mockModel = {
      findById: jest.fn().mockResolvedValue(sampleDoc),
      find: jest.fn().mockResolvedValue([sampleDoc])
    };
    const repo = new GuestRepository({ model: mockModel });

    const guest = await repo.findById('user-1');
    expect(guest).toBeInstanceOf(Guest);
    expect(guest.fullName).toBe('Ansika Singh');

    const matches = await repo.search({ email: 'ansika@example.com', role: 'user' });
    expect(mockModel.find).toHaveBeenCalledWith({
      email: 'ansika@example.com',
      role: 'user'
    });
    expect(matches).toHaveLength(1);
    expect(matches[0]).toBeInstanceOf(Guest);
  });

  test('save() and deleteById() delegate to model', async () => {
    const mockModel = {
      create: jest.fn().mockResolvedValue(sampleDoc),
      findByIdAndUpdate: jest.fn().mockResolvedValue(sampleDoc),
      findByIdAndDelete: jest.fn().mockResolvedValue(sampleDoc)
    };
    const repo = new GuestRepository({ model: mockModel });

    const guest = new Guest({
      id: 'user-1',
      userName: 'ansika',
      fullName: 'Ansika Singh',
      email: 'ansika@example.com'
    });
    const updated = await repo.save(guest);
    expect(mockModel.findByIdAndUpdate).toHaveBeenCalled();
    expect(updated.id).toBe('user-1');
    expect(await repo.deleteById('user-1')).toBe(true);
  });
});
