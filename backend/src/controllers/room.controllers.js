/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

const fs = require('fs');
const appRoot = require('app-root-path');
const logger = require('../middleware/winston.logger');
const { errorResponse, successResponse } = require('../configs/app.response');
const { createContainer } = require('../container');

let cachedContainer = null;
const getRoomInventoryService = () => {
  if (!cachedContainer) {
    cachedContainer = createContainer();
  }
  return cachedContainer.services.roomInventoryService;
};

const cleanupUploadedFiles = (files = []) => {
  for (const element of files) {
    fs.unlink(`${appRoot}/public/uploads/rooms/${element.filename}`, (err) => {
      if (err) { logger.error(err); }
    });
  }
};

const cleanupStoredImages = (images = []) => {
  for (const imagePath of images) {
    const url = typeof imagePath === 'string' ? imagePath : imagePath.url;
    fs.unlink(`${appRoot}/public/${url}`, (err) => {
      if (err) { logger.error(err); }
    });
  }
};

const toRoomDto = (room) => ({
  id: room.id,
  room_name: room.name,
  room_slug: room.slug,
  room_type: room.type,
  room_price: room.pricePerNight.getAmount(),
  room_size: room.size,
  room_capacity: room.capacity,
  allow_pets: room.allowPets,
  provide_breakfast: room.provideBreakfast,
  featured_room: room.featured,
  room_description: room.description,
  room_status: room.status,
  extra_facilities: room.extraFacilities,
  room_images: (room.images || []).map((url) => ({
    url: (process.env.APP_BASE_URL || '') + url
  }))
});

const paginateRooms = (rooms, query = {}) => {
  const page = query.page ? parseInt(query.page, 10) : 1;
  const limit = query.limit ? parseInt(query.limit, 10) : 1000;
  const start = (page - 1) * limit;
  const sliced = rooms.slice(start, start + limit);

  return {
    rows: sliced.map(toRoomDto),
    total_rows: rooms.length,
    response_rows: sliced.length,
    total_page: Math.ceil(rooms.length / limit),
    current_page: page
  };
};

const validateRoomRequestBody = (req, res) => {
  const {
    room_name, room_slug, room_type, room_price, room_size, room_capacity, room_description, extra_facilities
  } = req.body;

  const requiredFields = [
    ['room_name', room_name],
    ['room_slug', room_slug],
    ['room_type', room_type],
    ['room_price', room_price],
    ['room_size', room_size],
    ['room_capacity', room_capacity],
    ['room_description', room_description]
  ];

  for (const [field, value] of requiredFields) {
    if (!value) {
      cleanupUploadedFiles(req.files);
      res.status(400).json(errorResponse(1, 'FAILED', `\`${field}\` filed is required`));
      return false;
    }
  }

  if (!extra_facilities || !extra_facilities[0]) {
    cleanupUploadedFiles(req.files);
    res.status(400).json(errorResponse(1, 'FAILED', 'Minimum 1 `extra_facilities` filed is required'));
    return false;
  }

  if (!req.files || !req.files[0]) {
    cleanupUploadedFiles(req.files);
    res.status(400).json(errorResponse(1, 'FAILED', 'Minimum 1 `room_images` filed is required '));
    return false;
  }

  return true;
};

// TODO: Controller for create new room
exports.createRoom = async (req, res) => {
  try {
    if (!validateRoomRequestBody(req, res)) return;

    const {
      room_name, room_slug, room_type, room_price, room_size, room_capacity,
      allow_pets, provide_breakfast, featured_room, room_description, extra_facilities
    } = req.body;

    const service = getRoomInventoryService();
    const room = await service.createRoom({
      name: room_name,
      slug: room_slug,
      type: room_type,
      pricePerNight: room_price,
      size: room_size,
      capacity: room_capacity,
      allowPets: allow_pets,
      provideBreakfast: provide_breakfast,
      featured: featured_room,
      description: room_description,
      extraFacilities: extra_facilities,
      images: req.files.map((file) => `/uploads/rooms/${file.filename}`)
    });

    res.status(201).json(successResponse(
      0,
      'SUCCESS',
      'New room create successful',
      toRoomDto(room)
    ));
  } catch (error) {
    cleanupUploadedFiles(req.files);
    if (error.message && error.message.includes('already exists')) {
      return res.status(409).json(errorResponse(9, 'ALREADY EXIST', error.message));
    }
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: Controller for get all rooms list
exports.getRoomsList = async (req, res) => {
  try {
    const service = getRoomInventoryService();
    const criteria = req.query && req.query.keyword ? { keyword: req.query.keyword } : {};
    const rooms = await service.list(criteria);

    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Rooms list data found successful',
      paginateRooms(rooms, req.query)
    ));
  } catch (error) {
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: Controller for find a room by id or room slug_name
exports.getRoomByIdOrSlugName = async (req, res) => {
  try {
    const service = getRoomInventoryService();
    let room = null;
    if (/^[0-9a-fA-F]{24}$/.test(req.params.id)) {
      room = await service.getRoom(req.params.id);
    } else {
      const matches = await service.list({ slug: String(req.params.id).toLowerCase() });
      room = matches[0] || null;
    }

    if (!room) {
      return res.status(404).json(errorResponse(4, 'UNKNOWN ACCESS', 'Room does not exist'));
    }

    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'User information get successful',
      toRoomDto(room)
    ));
  } catch (error) {
    if (error.message && error.message.startsWith('Room not found')) {
      return res.status(404).json(errorResponse(4, 'UNKNOWN ACCESS', 'Room does not exist'));
    }
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: Controller for edit room
exports.editRoomByAdmin = async (req, res) => {
  try {
    if (!validateRoomRequestBody(req, res)) return;

    const service = getRoomInventoryService();
    let existingRoom;
    try {
      existingRoom = await service.getRoom(req.params.id);
    } catch (lookupError) {
      cleanupUploadedFiles(req.files);
      return res.status(404).json(errorResponse(4, 'UNKNOWN ACCESS', 'Room does not exist'));
    }

    cleanupStoredImages(existingRoom.images);

    const {
      room_name, room_slug, room_type, room_price, room_size, room_capacity,
      allow_pets, provide_breakfast, featured_room, room_description, extra_facilities
    } = req.body;

    const updatedRoom = await service.updateRoom(existingRoom.id, {
      name: room_name,
      slug: room_slug,
      type: room_type,
      pricePerNight: room_price,
      size: room_size,
      capacity: room_capacity,
      allowPets: allow_pets,
      provideBreakfast: provide_breakfast,
      featured: featured_room,
      description: room_description,
      extraFacilities: extra_facilities,
      images: req.files.map((file) => `/uploads/rooms/${file.filename}`)
    });

    res.status(201).json(successResponse(
      0,
      'SUCCESS',
      'New room updated successful',
      toRoomDto(updatedRoom)
    ));
  } catch (error) {
    cleanupUploadedFiles(req.files);
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: Controller for delete room using ID by admin
exports.deleteRoomById = async (req, res) => {
  try {
    const service = getRoomInventoryService();
    const { room } = await service.deleteRoom(req.params.id);
    cleanupStoredImages(room.images);

    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Room delete form database successful'
    ));
  } catch (error) {
    if (error.message && error.message.startsWith('Room not found')) {
      return res.status(404).json(errorResponse(4, 'UNKNOWN ACCESS', 'Room does not exist'));
    }
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: Controller for get featured rooms list
exports.getFeaturedRoomsList = async (req, res) => {
  try {
    const service = getRoomInventoryService();
    const criteria = { featured: true };
    if (req.query && req.query.keyword) {
      criteria.keyword = req.query.keyword;
    }
    const rooms = await service.list(criteria);

    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Featured rooms list data found successful',
      paginateRooms(rooms, req.query)
    ));
  } catch (error) {
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};
