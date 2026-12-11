![Frontend Screenshot](./frontend-screenshot.png)

# 🏨 Hotel Reservation System | Software Design Studio (CS305A)

**SOFTWARE DESIGN STUDIO | CS305A | SEMESTER V | AEC**  
**Dept. of Information Science & Engineering | Cambridge Institute of Technology, K.R. Puram, Bengaluru**

Applying design principles from **Modules 1, 2, and 3** (Ousterhout *A Philosophy of Software Design* Ch. 1–9; Martin *Clean Code* Ch. 1 & 3) to build a modular hotel reservation system: **search rooms, book, modify, cancel, check-in / check-out, bill and pay** across **Guest**, **Front-desk staff**, and **Admin** roles.

## 🌐 Local URLs

| Application         | Local URL               | Description                                       |
| ------------------- | ----------------------- | ------------------------------------------------- |
| 🌟 **Frontend App** | `http://localhost:3034` | Guest interface (Home, Rooms, Booking, Profile & `/design` SDS Syllabus page). |
| 🖥️ **Staff / Admin Panel**  | `http://localhost:3033` | Management & Front-desk portal for check-in/check-out, rooms, and users.          |
| ⚙️ **Backend API**  | `http://localhost:5000` | Express REST API & in-memory demo mode server.    |

## 📋 Table of Contents

- [Features](#-features)
- [Technology Stack](#️-technology-stack)
- [System Architecture](#️-system-architecture)
- [Database Schema](#-database-schema)
- [API Documentation](#-api-documentation)
- [Installation & Setup](#-installation--setup)
- [Usage](#-usage)
- [Contributing](#-contributing)
- [License](#-license)

## ✨ Features

### 🔐 Authentication & Authorization

- **User Registration/Login** with email verification
- **JWT-based authentication** with access and refresh tokens
- **Password reset** functionality with secure token system
- **Role-based access control** (`Guest`, `Front-desk staff`, `Admin`)
- **Account status management** (Active/Blocked/Verified)

### 🏠 Room Management

- **Room CRUD operations** with image uploads
- **Room categorization** (Single, Couple, Family, Presidential)
- **Room status tracking** (Available, Unavailable, Booked)
- **Featured rooms** highlighting
- **Advanced room filtering** and search capabilities
- **Room capacity and pricing** management

### 📅 Booking, Pricing & Billing System

- **Date-based booking & modification** (`reserve`, `modify`, `cancel`) with half-open `DateRange` overlap validation
- **Live PricingPolicy quote** (`nights`, `nightlyRate`, `subtotal`, `discount`, `tax`, `total`, seasonal/weekend multipliers, `checkInTime`, `checkOutTime`, `cancellationWindowHours`)
- **Billing & PaymentGateway** (`BillingService` + `MockPaymentGateway` instant pay option & `RealPaymentGateway` adapter)
- **Check-in / Check-out lifecycle** (`Pending`, `Approved`, `Checked-In`, `Checked-Out`, `In Reviews`, `Completed`, `Cancelled`, `Rejected`)
- **Booking history & modification** for Guests, and **Check-in / Check-out management** for Front-desk staff & Admin

### ⭐ Review System

- **Room reviews and ratings** (1-5 stars)
- **User review management**
- **Review editing and deletion**
- **Average rating calculations**

### 👤 User Management

- **User profile management** with avatar uploads
- **Admin dashboard** with comprehensive statistics
- **User role management**
- **Account blocking/unblocking**

### 📊 Admin Dashboard

- **Real-time statistics** (Users, Rooms, Bookings)
- **Data visualization** with charts and counters
- **User and booking management**
- **Room inventory management**

## 🛠️ Technology Stack

### Backend

- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB object modeling
- **JWT** - Authentication tokens
- **Bcrypt.js** - Password hashing
- **Multer** - File upload handling
- **SendGrid** - Email service
- **Winston** - Logging
- **Morgan** - HTTP request logging
- **Helmet** - Security headers
- **CORS** - Cross-origin resource sharing
- **Express Rate Limit** - API rate limiting

### Frontend (Client)

- **Next.js 13** - React framework with SSR
- **React 18** - UI library
- **Redux Toolkit** - State management
- **Ant Design** - UI component library
- **Styled Components** - CSS-in-JS styling
- **Axios** - HTTP client
- **Day.js** - Date manipulation
- **React Icons** - Icon components

### Admin Panel

- **React 18** - UI library
- **Redux Toolkit** - State management
- **Ant Design** - UI component library
- **Tailwind CSS** - Utility-first CSS framework
- **React Router Dom** - Client-side routing
- **React CountUp** - Animated counters
- **JWT Decode** - Token decoding

## 🏗️ System Architecture

```drawio
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Admin Panel   │    │    Backend      │
│   (Next.js)     │    │   (React.js)    │    │   (Node.js)     │
│                 │    │                 │    │                 │
│ • User Interface│    │ • Admin Dashboard│   │ • REST API      │
│ • Room Booking  │◄──►│ • Management    │◄──►│ • Authentication│
│ • User Profile  │    │ • Analytics     │    │ • Business Logic│
│ • Reviews       │    │ • CRUD Operations│   │ • File Upload   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                        │
                                                        ▼
                                               ┌─────────────────┐
                                               │    MongoDB      │
                                               │                 │
                                               │ • Users         │
                                               │ • Rooms         │
                                               │ • Bookings      │
                                               │ • Reviews       │
                                               └─────────────────┘
```

## 📊 Database Schema

### User Model

```javascript
{
  userName: String (unique),
  fullName: String,
  email: String (unique),
  phone: String,
  password: String (hashed),
  avatar: String,
  gender: Enum ['male', 'female'],
  dob: Date,
  address: String,
  role: Enum ['admin', 'user'],
  verified: Boolean,
  status: Enum ['register', 'login', 'logout', 'blocked']
}
```

### Room Model

```javascript
{
  room_name: String (unique),
  room_slug: String,
  room_type: Enum ['single', 'couple', 'family', 'presidential'],
  room_price: Number,
  room_size: Number,
  room_capacity: Number,
  allow_pets: Boolean,
  provide_breakfast: Boolean,
  featured_room: Boolean,
  room_description: String,
  extra_facilities: [String],
  room_images: [{ url: String }],
  room_status: Enum ['available', 'unavailable', 'booked'],
  created_by: ObjectId (ref: Users)
}
```

### Booking Model

```javascript
{
  room_id: ObjectId (ref: Rooms),
  booking_dates: [Date],
  booking_status: Enum ['pending', 'cancel', 'approved', 'rejected', 'in-reviews', 'completed'],
  booking_by: ObjectId (ref: Users),
  reviews: ObjectId (ref: Reviews)
}
```

### Review Model

```javascript
{
  user_id: ObjectId (ref: Users),
  room_id: ObjectId (ref: Rooms),
  booking_id: ObjectId (ref: Bookings),
  rating: Number (1-5),
  message: String
}
```

## 📚 API Documentation

### Authentication Routes

```curl
POST /api/v1/auth/registration          - User registration
POST /api/v1/auth/login                 - User login
POST /api/v1/auth/logout                - User logout
POST /api/v1/auth/forgot-password       - Request password reset
POST /api/v1/auth/reset-password/:token - Reset password
POST /api/v1/auth/change-password       - Change password
POST /api/v1/auth/verify-email/:token   - Verify email
GET  /api/v1/auth/refresh-token         - Refresh JWT token
```

### Room Routes

```curl
GET    /api/v1/all-rooms-list                   - Get all rooms
GET    /api/v1/get-room-by-id-or-slug-name/:id  - Get room details
GET    /api/v1/featured-rooms-list              - Get featured rooms
POST   /api/v1/create-room                      - Create room (Admin)
PUT    /api/v1/edit-room/:id                    - Edit room (Admin)
DELETE /api/v1/delete-room/:id                  - Delete room (Admin)
```

### Booking & Pricing Routes

```curl
POST /api/v1/pricing-quote/:id            - Quote stay price & check availability
POST /api/v1/placed-booking-order/:id     - Place booking order (optional pay_now via BillingService)
GET  /api/v1/get-user-booking-orders      - Get user bookings
PUT  /api/v1/modify-booking-order/:id     - Modify booking stay dates
PUT  /api/v1/cancel-booking-order/:id     - Cancel booking
GET  /api/v1/get-all-booking-orders       - Get all bookings (Front-desk staff / Admin)
PUT  /api/v1/updated-booking-order/:id    - Update booking status: approved/rejected/checked-in/checked-out/in-reviews (Front-desk staff / Admin)
```

### User Routes

```curl
GET    /api/v1/get-user           - Get current user
GET    /api/v1/get-user/:id       - Get user by ID (Admin)
PUT    /api/v1/update-user        - Update user profile
PUT    /api/v1/avatar-update      - Update user avatar
DELETE /api/v1/delete-user        - Delete current user
DELETE /api/v1/delete-user/:id    - Delete user by ID (Admin)
GET    /api/v1/all-users-list     - Get all users (Admin)
PUT    /api/v1/blocked-user/:id   - Block user (Admin)
PUT    /api/v1/unblocked-user/:id - Unblock user (Admin)
```

### Review Routes

```curl
POST /api/v1/room-review-add/:id            - Add room review
GET  /api/v1/get-room-reviews-list/:room_id - Get room reviews
PUT  /api/v1/edit-room-review/:review_id    - Edit review
```

## 🚀 Installation & Setup

### Prerequisites

- Node.js (v14 or higher)
- MongoDB (local or cloud)
- npm or yarn package manager

### 1. Clone the Repository

```bash
git clone https://github.com/bishnu24ise-prog/Hotel-Reservation-System-SDS.git
cd Hotel-Reservation-System-SDS
```

### 1b. Quick Start (Offline / In-Memory Demo Mode — No MongoDB Required)

Set `DEMO_MODE=true` (or omit `MONGO_URI` in `backend/.env`) to run with the built-in in-memory store:
- Seeds **13 sample rooms** (including 3 featured rooms) and serves room images from `backend/docs/db-backup-7-22-2023/uploads`.
- Seeds **mixed positive (4–5★) and negative (1–3★) guest reviews** across all rooms, plus an `in-reviews` stay for testing new review submission.
- Includes **3 role-based demo accounts**:
  - **Guest:** `user@demo.com` / `Demo@123`
  - **Front-desk Staff:** `staff@demo.com` / `Demo@123`
  - **Admin:** `admin@demo.com` / `Demo@123`
- Includes a `buffer.SlowBuffer` compatibility wrapper (`backend/src/shared/jwt.js`) for Node.js 25/26+.

### 2. Backend Setup

```bash
cd backend
npm install
```

Create `.env` file in backend directory with your configuration values.

### 3. Frontend Setup

```bash
cd frontend
npm install
```

Create `.env.local` file in frontend directory with your API configuration.

### 4. Admin Panel Setup

```bash
cd admin-panel
npm install
```

Create `.env` file in admin-panel directory with your API configuration.

### 5. Start the Applications

#### Start Backend Server

```bash
cd backend
npm run dev  # Development mode
npm start    # Production mode
```

#### Start Frontend Application

```bash
cd frontend
npm run dev  # Runs on http://localhost:3034
```

#### Start Admin Panel

```bash
cd admin-panel
npm start    # Runs on http://localhost:3033
```

## 📖 Usage

### For End Users (Frontend)

1. **Register/Login**: Create account or login with existing credentials
2. **Browse Rooms**: View available rooms with filters and search
3. **Book Rooms**: Select dates and book available rooms
4. **Manage Bookings**: View, track, and cancel bookings
5. **Leave Reviews**: Rate and review booked rooms
6. **Profile Management**: Update personal information and avatar

### For Administrators (Admin Panel)

1. **Dashboard**: View system statistics and analytics
2. **User Management**: Manage user accounts, roles, and status
3. **Room Management**: Add, edit, delete, and manage room inventory
4. **Booking Management**: Oversee all bookings and update statuses
5. **Review Moderation**: Monitor and manage user reviews

## 🔒 Security Features

- **JWT Authentication** with access and refresh tokens
- **Password hashing** using bcrypt
- **Input validation** and sanitization
- **Rate limiting** to prevent abuse
- **CORS configuration** for secure cross-origin requests
- **Helmet** for security headers
- **File upload restrictions** and validation
- **Environment variable protection**

## 📱 Responsive Design

All applications are fully responsive and optimized for:

- Desktop computers
- Tablets
- Mobile devices
- Various screen sizes and orientations

## 🛡️ Testing

### Backend Testing

```bash
cd backend
npm test        # Run tests
npm run coverage # Run tests with coverage
```

### Linting

```bash
# Backend
cd backend && npm run lint

# Frontend
cd frontend && npm run lint

# Admin Panel
cd admin-panel && npm run lint
```

## 🚀 Deployment

### Backend Deployment

- Deploy to platforms like Heroku, Railway, or AWS
- Ensure MongoDB connection (MongoDB Atlas recommended)
- Set production environment variables
- Configure CORS for production domains

### Frontend Deployment

- Deploy to Vercel, Netlify, or similar platforms
- Update API URLs for production
- Configure environment variables

### Admin Panel Deployment

- Build and deploy to static hosting platforms
- Update API configurations for production

## 👥 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

See the [LICENSE](LICENSE) file (Apache License 2.0) for details.

## 🤝 Attribution

This project is derived from [SamiurRahmanMukul/Hotel-Room-Booking-System](https://github.com/SamiurRahmanMukul/Hotel-Room-Booking-System).

### What Our Team Changed (Software Design Studio - CS305A, Semester V, AEC)
**Department:** Dept. of Information Science & Engineering | **Institution:** Cambridge Institute of Technology, K.R. Puram, Bengaluru  
**Team Members:** Ansika Singh, Bishnu Kumar Sardar, Kushal S, Haricharan  
**Course Outcomes Addressed:** **CO1** (sources of complexity) | **CO2** (modular software) | **CO3** (information hiding and generalization) | **CO4** (general-purpose vs special-purpose code)

On the `design-refactor` branch, our team refactored and extended the codebase to align with our Software Design Studio (**Modules 1–3**: Complexity in Software, Modular Design, General-Purpose Modules) syllabus and deck:
- **5-Layer Architecture & Design Rules:** Enforcing `Presentation -> Application / Service -> Domain -> Persistence -> Database` (`docs/ANALYSIS.md`, `docs/DESIGN.md`).
- **Module 2 (8-Module Decomposition & Deep Modules):** `Auth`, `Guest`, `RoomInventory`, `Availability`, `Reservation` (`reserve()`, `modify()`, `cancel()`, `get()`, `isAvailable()`), `Pricing` (`quote(stay)`), `Billing` (`invoice`, `pay`), `Notification` (`send(event)`), enforcing CQS, information hiding, one level of abstraction, and avoiding temporal decomposition.
- **Module 1 & 3 (Strategic Programming & General-Purpose Modules):** Centralising `PricingPolicy` (rates, tax, seasonal/weekend/discount rules), `CancellationPolicy` (`cancellationWindowHours`), `AvailabilityService` (date-overlap checks), general-purpose `DateRange`, `Money`, `Repository`, `Logger`, `CachingRepositoryDecorator` & `LoggingRepositoryDecorator`, `PaymentGateway` interface vs `MockPaymentGateway` / `RealPaymentGateway`, and centralized `hotel.config.js` parameters (`checkInTime`, `checkOutTime`, `taxRate`, `cancellationWindowHours`).
- **End-to-End Syllabus Flows & Demo Mode:** Wired `PricingService` quotes, `BillingService` instant pay, `ReservationService.modify()`, `Guest` / `Front-desk staff` / `Admin` roles, check-in / check-out status transitions, the `/design` interactive SDS syllabus page, and offline in-memory demo mode (`backend/src/demo/`) with 13 rooms, positive/negative reviews, and Node.js 26 JWT compatibility (`backend/src/shared/jwt.js`), verified by 25 Jest test suites.

## 👨‍💻 Team

- **Ansika Singh**
- **Bishnu Kumar Sardar**
- **Kushal S**
- **Haricharan**

- 🐙 Repository: [bishnu24ise-prog/Hotel-Reservation-System-SDS](https://github.com/bishnu24ise-prog/Hotel-Reservation-System-SDS)

## 🙏 Acknowledgments

- Express.js team for the robust web framework
- MongoDB team for the flexible database solution
- React and Next.js teams for the powerful frontend frameworks
- Ant Design team for the comprehensive UI component library
- All open-source contributors who made this project possible

---

<p align="center">
  <strong>⭐ If you found this project helpful, please give it a star! ⭐</strong>
</p>
