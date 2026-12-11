/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

const router = require('express').Router();
const { isAuthenticatedUser, isBlocked, isStaffOrAdmin } = require('../middleware/app.authentication');
const {
  placedBookingOrder,
  getBookingOrderByUserId,
  cancelSelfBookingOrder,
  getBookingOrderForAdmin,
  updatedBookingOrderByAdmin,
  getPricingQuote,
  modifySelfBookingOrder
} = require('../controllers/booking.controllers');

// route for pricing quote and availability preview
router.route('/pricing-quote/:id').post(getPricingQuote);

// route for placed a room booking order
router.route('/placed-booking-order/:id').post(isAuthenticatedUser, isBlocked, placedBookingOrder);

// routes for a user get bookings list, modify dates, and cancel booking order
router.route('/get-user-booking-orders').get(isAuthenticatedUser, isBlocked, getBookingOrderByUserId);
router.route('/modify-booking-order/:id').put(isAuthenticatedUser, isBlocked, modifySelfBookingOrder);
router.route('/cancel-booking-order/:id').put(isAuthenticatedUser, isBlocked, cancelSelfBookingOrder);

// routes for front-desk staff / admin get all bookings list and update booking status (approve, reject, check-in, check-out, in-reviews)
router.route('/get-all-booking-orders').get(isAuthenticatedUser, isBlocked, isStaffOrAdmin, getBookingOrderForAdmin);
router.route('/updated-booking-order/:id').put(isAuthenticatedUser, isBlocked, isStaffOrAdmin, updatedBookingOrderByAdmin);

module.exports = router;
