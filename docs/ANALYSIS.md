# Codebase Analysis — Hotel Room Booking System

**Course:** Software Design Studio (CS305A) — Cambridge Institute of Technology  
**Team:** Ansika Singh, Bishnu Kumar Sardar, Kushal S, Haricharan  
**Base Repository:** [SamiurRahmanMukul/Hotel-Room-Booking-System](https://github.com/SamiurRahmanMukul/Hotel-Room-Booking-System)  
**Branch:** `design-refactor`

---

## 1. Current Tech Stack & Architecture

The upstream repository is a 3-package JavaScript monorepo:

- **`backend/`**: Node.js + Express (`^4.18.2`), MongoDB + Mongoose (`^6.6.7`), JWT (`jsonwebtoken`), `bcryptjs`, `winston` / `morgan`, `@sendgrid/mail`, `multer`, Jest + Supertest.
- **`frontend/`**: Next.js 13 (`13.0.6`), React 18, Redux Toolkit, Ant Design 5, `axios`, `dayjs`, `react-multi-date-picker`.
- **`admin-panel/`**: React 18 (Create React App), Redux Toolkit, Ant Design 5, `react-router-dom`.

### Current Backend Architecture
The backend follows a flat **Routes → Controllers → Mongoose Models** pattern:
- `backend/src/routes/*.js` wires Express routes directly to controller functions.
- `backend/src/controllers/*.js` handles HTTP request parsing, input validation, business rules, direct Mongoose queries, response DTO mapping, and file system cleanup all in the same functions.
- `backend/src/models/*.js` defines Mongoose schemas (`Users`, `Rooms`, `Bookings`, `Reviews`) with embedded validation hooks.
- `backend/src/configs/` mixes response helpers (`app.response.js`), query helpers (`api.feature.js`), CORS, and SendGrid mail setup.

---

## 2. Violations of `Hotel_Reservation_System_SDS.pdf` (Modules 1–3)

### Module 1: Strategic Design & Layered Architecture
1. **Direct Database Access from Presentation/Controllers**
   - `backend/src/controllers/booking.controllers.js` and `backend/src/controllers/room.controllers.js` call Mongoose models (`Room.findById`, `Booking.create`, `Booking.find`, `Room.findOne`) directly.
   - There is **no Service layer**, **no Domain layer**, and **no Repository layer**.
2. **Flawed & Duplicated Availability Logic**
   - `placedBookingOrder` (`booking.controllers.js:41-57`) checks a global `myRoom.room_status === 'unavailable' | 'booked'` flag instead of checking date-range overlap against active bookings.
   - `updatedBookingOrderByAdmin` (`booking.controllers.js:446-448`) mutates `myRoom.room_status = 'booked'` when any booking is approved, blocking the entire room for all future dates, and only resets it to `'available'` on `'in-reviews'`.
   - Date validation is split across `backend/src/lib/booking.dates.validator.js` (`validateBookingDates`, `bookingDatesBeforeCurrentDate`), `backend/src/models/booking.model.js` (schema validator), and `booking.controllers.js` (manual checks).
3. **Hard-Coded Rules in UI & Missing Pricing/Billing**
   - `frontend/components/utilities/OrderPlaceModal.jsx` hard-codes stay constraints (`selectedDates.length > 5`, `minDate = today + 1`, `maxDate = today + 30`).
   - There is no `PricingPolicy`, `PricingService`, `BillingService`, or `PaymentGateway`—`room_price` is a raw number with no night calculation, tax rate, or payment workflow.
4. **High Change Amplification & Duplication**
   - `getBookingOrderByUserId` (`booking.controllers.js:86-203`) and `getBookingOrderForAdmin` (`booking.controllers.js:261-378`) each query MongoDB twice (once for total count, once for pagination) and duplicate a ~65-line response mapping block.

### Module 2: Modular Design, Interfaces & CQS
1. **Missing 8-Module Decomposition**
   - The SDS specifies 8 modules: `Auth`, `Guest`, `RoomInventory`, `Availability`, `Reservation`, `Pricing`, `Billing`, `Notification`.
   - Currently, `Guest`, `RoomInventory`, `Availability`, `Pricing`, and `Billing` do not exist as distinct modules, and `Notification` is coupled inside `configs/send.mail.js`.
2. **No Small, Deep `ReservationService` Interface**
   - `booking.controllers.js` is 524 lines mixing HTTP status codes, regex ObjectId checks, business state transitions, and DB persistence.
   - There is no `ReservationService` exposing a clean `reserve()`, `cancel()`, `get()`, `isAvailable()` interface.
3. **Information Leakage**
   - Controllers know Mongoose `_id` formats, `validateBeforeSave: false` workarounds, `process.env.APP_BASE_URL` image URL assembly, and internal `room_status` side effects.
4. **CQS (Command-Query Separation) Violations**
   - Queries and state-changing logic are interleaved in controller handlers, and `getBookingOrderByUserId` / `getBookingOrderForAdmin` mix query construction with response formatting and error-throwing on empty results (`404`).

### Module 3: General-Purpose Modules, Contracts & Config
1. **Missing General-Purpose Building Blocks**
   - No reusable `DateRange` value object (with `overlaps()`), no `Money` value object, no generic `Repository` contract, and no standalone `Logger` abstraction (`winston.logger.js` is imported directly in `room.controllers.js`).
2. **Interface Duplication**
   - `room.controllers.js` exposes separate endpoints/controllers (`getRoomsList`, `getRoomByIdOrSlugName`, `getFeaturedRoomsList`) instead of a unified `search(criteria)` capability.
   - `frontend/components/rooms/RoomsFilter.jsx` defines separate filtering handlers (`roomTypeFiltering`, `roomPriceFiltering`, and separate `useEffect` hooks for breakfast/pets) that overwrite each other's filtered results.
3. **Missing Configuration Parameters**
   - Check-in time, tax rate, and cancellation window are missing from config. Cancellation in `cancelSelfBookingOrder` (`booking.controllers.js:232`) is hard-coded to `booking_status !== 'pending'` rather than evaluating a configurable cancellation window against check-in.
4. **Missing `PaymentGateway` Interface & Repository Decorators**
   - No `PaymentGateway` interface (mock vs. real implementation).
   - No logging or caching decorators around repositories.

---

## 3. JavaScript Adaptation Strategy for Step 3

Because the backend is written in **JavaScript (CommonJS)** rather than TypeScript or Java:
- **Interfaces / Contracts**: We will define explicit base classes / documented contracts (using JSDoc `@interface` / `@implements` annotations and base classes whose unimplemented methods throw `NotImplementedError`) so every layer (`Presentation -> Service -> Domain -> Repository -> Database`) depends only on the contract of the layer below.
- **Preserving Existing API Behavior**: Existing Express routes will be refactored to delegate to the new Service layer while keeping HTTP contracts compatible so the app continues to run cleanly.
