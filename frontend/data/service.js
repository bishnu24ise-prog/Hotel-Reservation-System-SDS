/**
 * @name Hotel Room Booking System
 * @author Md. Samiur Rahman (Mukul)
 * @description Hotel Room Booking and Management System Software ~ Developed By Md. Samiur Rahman (Mukul)
 * @copyright ©2023 ― Md. Samiur Rahman (Mukul). All rights reserved.
 * @version v0.0.1
 *
 */

import {
  FaCalendarCheck, FaCreditCard, FaKey, FaSearch
} from 'react-icons/fa';

const services = [
  {
    icon: <FaSearch />,
    title: 'search & filter rooms',
    info: 'Unified room inventory search by type, max rate, breakfast, and pet policy without duplicated interfaces.'
  },
  {
    icon: <FaCalendarCheck />,
    title: 'reserve, modify & cancel',
    info: 'Deep ReservationService with half-open DateRange overlap protection and configurable CancellationPolicy.'
  },
  {
    icon: <FaCreditCard />,
    title: 'PricingPolicy & billing',
    info: 'Centralized rate, tax, and discount calculation via Money value objects and PaymentGateway billing.'
  },
  {
    icon: <FaKey />,
    title: 'check-in / out & reviews',
    info: 'Role-based Guest, Front-desk staff, and Admin workflows covering check-in, check-out, and guest ratings.'
  }
];

export default services;
