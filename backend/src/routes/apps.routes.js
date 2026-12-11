/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

const router = require('express').Router();
const { getDashboardData } = require('../controllers/apps.controllers');
const { isAuthenticatedUser, isBlocked, isStaffOrAdmin } = require('../middleware/app.authentication');

// get dashboard info by front-desk staff or admin
router.route('/dashboard').get(isAuthenticatedUser, isBlocked, isStaffOrAdmin, getDashboardData);

module.exports = router;
