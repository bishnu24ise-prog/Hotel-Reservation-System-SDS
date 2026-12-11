/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

const { errorResponse, successResponse } = require('../configs/app.response');
const { createContainer } = require('../container');
const { DateRange, toUtcMidnight } = require('../shared/date-range');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

let cachedContainer = null;
const getContainer = () => {
  if (!cachedContainer) {
    cachedContainer = createContainer();
  }
  return cachedContainer;
};
const getServices = () => getContainer().services;

const bookingDatesToRange = (dates) => {
  if (!Array.isArray(dates) || dates.length === 0) {
    throw new Error('Please provide valid future dates for `booking_dates`');
  }
  const normalized = dates.map((d) => toUtcMidnight(d).getTime()).sort((a, b) => a - b);
  return new DateRange(new Date(normalized[0]), new Date(normalized[normalized.length - 1] + MS_PER_DAY));
};

const mapBookingDocToDto = (data) => {
  const baseUrl = process.env.APP_BASE_URL || '';
  return {
    id: data?.id || data?._id,
    booking_dates: data?.booking_dates,
    booking_status: data?.booking_status,
    reviews: !data?.reviews ? null : {
      id: data?.reviews.id,
      room_id: data?.reviews.room_id,
      booking_id: data?.reviews.booking_id,
      rating: data?.reviews.rating,
      message: data?.reviews.message,
      reviews_by: {
        id: data?.reviews?.user_id?._id,
        userName: data?.reviews?.user_id?.userName,
        fullName: data?.reviews?.user_id?.fullName,
        email: data?.reviews?.user_id?.email,
        phone: data?.reviews?.user_id?.phone,
        avatar: baseUrl + data?.reviews?.user_id?.avatar,
        gender: data?.reviews?.user_id?.gender,
        dob: data?.reviews?.user_id?.dob,
        address: data?.reviews?.user_id?.address,
        role: data?.reviews?.user_id?.role,
        verified: data?.reviews?.user_id?.verified,
        status: data?.reviews?.user_id?.status,
        createdAt: data?.reviews?.user_id?.createdAt,
        updatedAt: data?.reviews?.user_id?.updatedAt
      },
      created_at: data?.reviews?.createdAt,
      updated_at: data?.reviews?.updatedAt
    },
    booking_by: {
      id: data?.booking_by?._id,
      userName: data?.booking_by?.userName,
      fullName: data?.booking_by?.fullName,
      email: data?.booking_by?.email,
      phone: data?.booking_by?.phone,
      avatar: baseUrl + data?.booking_by?.avatar,
      gender: data?.booking_by?.gender,
      dob: data?.booking_by?.dob,
      address: data?.booking_by?.address,
      role: data?.booking_by?.role,
      verified: data?.booking_by?.verified,
      status: data?.booking_by?.status,
      createdAt: data?.booking_by?.createdAt,
      updatedAt: data?.booking_by?.updatedAt
    },
    room: {
      id: data?.room_id?._id,
      room_name: data?.room_id?.room_name,
      room_slug: data?.room_id?.room_slug,
      room_type: data?.room_id?.room_type,
      room_price: data?.room_id?.room_price,
      room_size: data?.room_id?.room_size,
      room_capacity: data?.room_id?.room_capacity,
      allow_pets: data?.room_id?.allow_pets,
      provide_breakfast: data?.room_id?.provide_breakfast,
      featured_room: data?.room_id?.featured_room,
      room_description: data?.room_id?.room_description,
      room_status: data?.room_id?.room_status,
      extra_facilities: data?.room_id?.extra_facilities,
      room_images: data?.room_id?.room_images?.map(
        (img) => ({ url: baseUrl + img.url })
      )
    },
    created_at: data?.createdAt,
    updated_at: data?.updatedAt
  };
};

const paginateMappedBookings = (rows, query = {}) => {
  const sorted = [...rows].sort((a, b) => {
    const tA = new Date(a.created_at || 0).getTime();
    const tB = new Date(b.created_at || 0).getTime();
    return query.sort === 'desc' ? tB - tA : tA - tB;
  });
  const page = query.page ? parseInt(query.page, 10) : 1;
  const limit = query.limit ? parseInt(query.limit, 10) : 1000;
  const start = (page - 1) * limit;
  const sliced = sorted.slice(start, start + limit);

  return {
    rows: sliced,
    total_rows: rows.length,
    response_rows: sliced.length,
    total_page: Math.ceil(rows.length / limit),
    current_page: page
  };
};

// TODO: controller for placed booking order
exports.placedBookingOrder = async (req, res) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) {
      return res.status(400).json(errorResponse(
        1,
        'FAILED',
        'Something went wrong. Probably room id missing/incorrect'
      ));
    }

    const { roomInventoryService, reservationService } = getServices();

    let room;
    try {
      room = await roomInventoryService.getRoomByIdOrSlug(req.params.id);
    } catch (lookupErr) {
      return res.status(404).json(errorResponse(4, 'UNKNOWN ACCESS', 'Room does not exist'));
    }

    if (room.status === 'unavailable') {
      return res.status(400).json(errorResponse(
        1,
        'FAILED',
        'Sorry! Current your sleeted room can\'t available'
      ));
    }

    let stay;
    try {
      stay = bookingDatesToRange(req.body.booking_dates);
    } catch (dateErr) {
      return res.status(400).json(errorResponse(1, 'FAILED', dateErr.message));
    }

    let result;
    const payNow = Boolean(req.body.pay_now);
    const discountRate = typeof req.body.discount_rate === 'number' ? req.body.discount_rate : 0;
    try {
      result = await reservationService.reserve(req.user.id, req.params.id, stay, {
        chargePayment: payNow,
        discountRate,
        bookingDates: req.body.booking_dates
      });
    } catch (reserveErr) {
      if (reserveErr.message && reserveErr.message.includes('unavailable')) {
        return res.status(400).json(errorResponse(
          1,
          'FAILED',
          'Sorry! Current your sleeted room is already booked for the selected dates'
        ));
      }
      throw reserveErr;
    }

    const booking = {
      _id: result.reservation.id,
      room_id: result.reservation.roomId,
      booking_dates: result.reservation.bookingDates,
      booking_status: result.reservation.status,
      booking_by: result.reservation.guestId,
      createdAt: result.reservation.createdAt,
      ...(result.invoice ? {
        invoice: {
          id: result.invoice.id,
          reservationId: result.invoice.reservationId,
          subtotal: result.invoice.subtotal.getAmount(),
          tax: result.invoice.tax.getAmount(),
          total: result.invoice.total.getAmount(),
          currency: result.invoice.total.getCurrency(),
          status: result.invoice.status,
          transactionId: result.invoice.transactionId,
          paidAt: result.invoice.paidAt
        }
      } : {}),
      ...(result.payment ? { payment: result.payment } : {})
    };

    res.status(201).json(successResponse(
      0,
      'SUCCESS',
      payNow
        ? 'Your room booking order is confirmed and paid successfully.'
        : 'Your room booking order placed successful. Please wait for confirmation.',
      booking
    ));
  } catch (error) {
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: controller for get all specific user booking order
exports.getBookingOrderByUserId = async (req, res) => {
  try {
    const { reservationQueryService } = getServices();
    const details = await reservationQueryService.listWithDetails({ guestId: req.user.id });

    if (!details || details.length === 0) {
      return res.status(404).json(errorResponse(
        4,
        'UNKNOWN ACCESS',
        'No bookings found for the specified user'
      ));
    }

    const mapped = details.map((item) => mapBookingDocToDto(item.raw));
    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Booking list retrieved successful',
      paginateMappedBookings(mapped, req.query)
    ));
  } catch (error) {
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: controller for cancel self booking order
exports.cancelSelfBookingOrder = async (req, res) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) {
      return res.status(400).json(errorResponse(
        1,
        'FAILED',
        'Something went wrong. Probably booking id missing/incorrect'
      ));
    }

    const { reservationService } = getServices();

    let reservation;
    try {
      // Preserving original pending-only cancellation rule until cancellation-window change is approved.
      ({ reservation } = await reservationService.cancel(req.params.id, {
        guestId: req.user.id,
        pendingOnly: true,
        now: new Date(0)
      }));
    } catch (cancelErr) {
      if (cancelErr.message && cancelErr.message.startsWith('Reservation not found')) {
        return res.status(404).json(errorResponse(
          4,
          'UNKNOWN ACCESS',
          'Booking not found or you are not authorized to cancel this booking'
        ));
      }
      return res.status(400).json(errorResponse(1, 'FAILED', cancelErr.message));
    }

    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Booking order has been canceled successful',
      {
        _id: reservation.id,
        room_id: reservation.roomId,
        booking_dates: reservation.bookingDates,
        booking_status: reservation.status,
        booking_by: reservation.guestId
      }
    ));
  } catch (error) {
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: controller for get all booking order by admin
exports.getBookingOrderForAdmin = async (req, res) => {
  try {
    const { reservationQueryService } = getServices();
    const details = await reservationQueryService.listWithDetails({});

    if (!details || details.length === 0) {
      return res.status(404).json(errorResponse(
        4,
        'UNKNOWN ACCESS',
        'No bookings found for the specified user'
      ));
    }

    const mapped = details.map((item) => mapBookingDocToDto(item.raw));
    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Booking list retrieved successful',
      paginateMappedBookings(mapped, req.query)
    ));
  } catch (error) {
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// TODO: controller for updated booking order by admin
exports.updatedBookingOrderByAdmin = async (req, res) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) {
      return res.status(400).json(errorResponse(
        1,
        'FAILED',
        'Something went wrong. Probably booking id missing/incorrect'
      ));
    }

    if (!req.body.booking_status) {
      return res.status(400).json(errorResponse(1, 'FAILED', '`booking_status` filed is required'));
    }

    const { reservationAdminService } = getServices();

    let updated;
    try {
      updated = await reservationAdminService.updateStatus(req.params.id, req.body.booking_status);
    } catch (err) {
      if (err.message && (err.message.startsWith('Reservation not found') || err.message.startsWith('Room not found'))) {
        const msg = err.message.startsWith('Room not found')
          ? 'Room does not exist'
          : 'Booking not found or you are not authorized to cancel this booking';
        return res.status(404).json(errorResponse(4, 'UNKNOWN ACCESS', msg));
      }
      return res.status(400).json(errorResponse(1, 'FAILED', err.message));
    }

    res.status(200).json(successResponse(
      0,
      'SUCCESS',
      `Booking order has been '${updated.status}' successful`,
      {
        _id: updated.id,
        room_id: updated.roomId,
        booking_dates: updated.bookingDates,
        booking_status: updated.status,
        booking_by: updated.guestId
      }
    ));
  } catch (error) {
    res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// Controller for pricing quote via PricingService and hotelConfig
exports.getPricingQuote = async (req, res) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) {
      return res.status(400).json(errorResponse(
        1,
        'FAILED',
        'Something went wrong. Probably room id missing/incorrect'
      ));
    }

    let stay;
    try {
      stay = bookingDatesToRange(req.body.booking_dates);
    } catch (dateErr) {
      return res.status(400).json(errorResponse(1, 'FAILED', dateErr.message));
    }

    const { services: { pricingService, availabilityService }, config } = getContainer();
    let quote;
    try {
      quote = await pricingService.quote(stay, {
        roomId: req.params.id,
        discountRate: typeof req.body.discount_rate === 'number' ? req.body.discount_rate : 0
      });
    } catch (lookupErr) {
      return res.status(404).json(errorResponse(4, 'UNKNOWN ACCESS', 'Room does not exist'));
    }

    const available = await availabilityService.isAvailable(req.params.id, stay);

    return res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Pricing quote computed successful',
      {
        available,
        nights: quote.nights,
        nightly_rate: quote.nightlyRate.getAmount(),
        subtotal: quote.subtotal.getAmount(),
        discount: quote.discount.getAmount(),
        tax: quote.tax.getAmount(),
        tax_rate: quote.taxRate,
        total: quote.total.getAmount(),
        currency: quote.total.getCurrency(),
        check_in_time: config.checkInTime,
        check_out_time: config.checkOutTime,
        cancellation_window_hours: config.cancellationWindowHours
      }
    ));
  } catch (error) {
    return res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};

// Controller for modifying an existing booking's dates via ReservationService.modify()
exports.modifySelfBookingOrder = async (req, res) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) {
      return res.status(400).json(errorResponse(
        1,
        'FAILED',
        'Something went wrong. Probably booking id missing/incorrect'
      ));
    }

    let newStay;
    try {
      newStay = bookingDatesToRange(req.body.booking_dates);
    } catch (dateErr) {
      return res.status(400).json(errorResponse(1, 'FAILED', dateErr.message));
    }

    const { reservationModifyService } = getServices();
    let modified;
    try {
      modified = await reservationModifyService.modify(req.params.id, newStay, {
        guestId: req.user.id,
        bookingDates: req.body.booking_dates
      });
    } catch (modifyErr) {
      if (modifyErr.message && modifyErr.message.startsWith('Reservation not found')) {
        return res.status(404).json(errorResponse(
          4,
          'UNKNOWN ACCESS',
          'Booking not found or you are not authorized to modify this booking'
        ));
      }
      return res.status(400).json(errorResponse(1, 'FAILED', modifyErr.message));
    }

    return res.status(200).json(successResponse(
      0,
      'SUCCESS',
      'Booking dates modified successful',
      {
        _id: modified.reservation.id,
        room_id: modified.reservation.roomId,
        booking_dates: modified.reservation.bookingDates,
        booking_status: modified.reservation.status,
        booking_by: modified.reservation.guestId,
        total_price: modified.quote.total.getAmount()
      }
    ));
  } catch (error) {
    return res.status(500).json(errorResponse(2, 'SERVER SIDE ERROR', error));
  }
};
