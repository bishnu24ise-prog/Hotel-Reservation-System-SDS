# Design Traceability — Hotel Reservation System

**Course:** Software Design Studio (CS305A) — Cambridge Institute of Technology  
**Team:** Ansika Singh, Bishnu Kumar Sardar, Kushal S, Haricharan  
**Design Source of Truth:** `Hotel_Reservation_System_SDS.pdf` (Modules 1–3)

---

## 1. JavaScript Interface Modelling Strategy

The SDS deck illustrates interfaces using Java-style `interface` syntax (Slide 8). Because the upstream backend is **JavaScript (CommonJS)**, we model interfaces as **ES6 base-class contracts** paired with JSDoc `@interface` annotations:
- Contracts (`Repository`, `Logger`, `PaymentGateway`, `NotificationChannel`) define the exact public method signatures and throw `NotImplementedError` if called without a concrete implementation.
- Services and decorators validate injected dependencies via `instanceof` checks and receive implementations through **constructor injection**, wired in the composition root (`backend/src/container.js`).
- This gives us strict substitutability (e.g., swapping `MockPaymentGateway` for `RealPaymentGateway`, or `RoomRepository` for an in-memory fake in Jest) without requiring TypeScript compilation.

---

## 2. Layered Architecture (`Presentation -> Service -> Domain -> Repository -> Database`)

| Layer | Location | Responsibility | Dependency Rule |
| :--- | :--- | :--- | :--- |
| **Presentation** | `backend/src/routes/`, `backend/src/controllers/` | HTTP parsing, auth middleware, response DTO formatting. Note: `auth.controllers.js` and `user.controllers.js` stay unchanged because their JWT and profile behaviour is already isolated and preserved. | Depends only on Service interfaces (Stage E2) |
| **Application / Service** | `backend/src/services/` | Use-case orchestration (`ReservationService`, `AvailabilityService`, `PricingService`, `BillingService`, `RoomInventoryService`, `GuestService`, `AuthService`, `NotificationService`) | Depends on Domain + Repository contracts |
| **Domain** | `backend/src/domain/` | Plain-JS entities (`Room`, `Guest`, `Reservation`, `Invoice`), policies (`PricingPolicy`, `CancellationPolicy`), `PaymentGateway` contract | Depends only on `shared/` and `configs/` (zero Mongoose/Express) |
| **Persistence** | `backend/src/repositories/` | `RoomRepository`, `ReservationRepository`, `GuestRepository`, plus `CachingRepositoryDecorator` & `LoggingRepositoryDecorator` | Repositories wrap Mongoose models; decorators depend only on `Repository` & `Logger` |
| **Cross-Cutting / Shared** | `backend/src/shared/`, `backend/src/configs/` | `DateRange`, `Money`, `Logger`, `Repository`, `hotel.config.js` | Pure, reusable, domain-agnostic modules |

---

## 3. Traceability Matrix (Modules 1–3)

### Module 1: Complexity & Strategic Design *(Ousterhout Ch. 1, 2; Martin Ch. 1)*
| SDS Topic | Implementation in Repo | File(s) |
| :--- | :--- | :--- |
| **Strategic vs tactical programming** | Replaced ad-hoc controller/UI checks with centralized `PricingPolicy` and `AvailabilityService` | `backend/src/domain/pricing.policy.js`, `backend/src/services/availability.service.js` |
| **Nature, symptoms & causes of complexity** | Eliminated change amplification from scattered date/price rules and mixed DB queries | `backend/src/container.js`, `backend/src/services/*` |
| **Clean code & cost of a mess** | Small single-purpose domain entities and pure value objects (`Money`, `DateRange`) | `backend/src/shared/money.js`, `backend/src/shared/date-range.js` |

### Module 2: Modular Design *(Ousterhout Ch. 3, 4, 5; Martin Ch. 3)*
| SDS Topic | Implementation in Repo | File(s) |
| :--- | :--- | :--- |
| **8-Module decomposition** | Explicit services for `Auth`, `Guest`, `RoomInventory`, `Availability`, `Reservation`, `Pricing`, `Billing`, `Notification` | `backend/src/services/*.service.js` |
| **Deep vs shallow modules & defining interfaces** | `ReservationService` exposes only 4 public methods (`reserve()`, `cancel()`, `get()`, `isAvailable()`), hiding locking, availability, pricing, billing, persistence, and notifications | `backend/src/services/reservation.service.js` |
| **Information hiding & leakage** | Date-overlap logic lives **only** in `AvailabilityService`; `Money` hides integer minor-unit math; repositories hide Mongoose schemas | `backend/src/services/availability.service.js`, `backend/src/repositories/*.repository.js` |
| **No temporal decomposition** | No `ReadStep` / `ValidateStep` / `WriteStep` classes; steps are private cohesion helpers inside `ReservationService` | `backend/src/services/reservation.service.js` |
| **One level of abstraction** | `ReservationService.reserve()` reads as a concise high-level outline delegating to private helpers | `backend/src/services/reservation.service.js` |
| **CQS (Command-Query Separation)** | `get()`, `isAvailable()`, `findFree()`, and `quote()` never mutate state; `reserve()` and `cancel()` are commands | `backend/src/services/reservation.service.js`, `backend/src/services/availability.service.js` |

### Module 3: General-Purpose Modules *(Ousterhout Ch. 6, 7, 8, 9)*
| SDS Topic | Implementation in Repo | File(s) |
| :--- | :--- | :--- |
| **General-purpose vs special-purpose code** | Reusable `DateRange`, `Money`, `Repository`, `Logger` kept separate from hotel-specific `PricingPolicy` and `CancellationPolicy` | `backend/src/shared/*`, `backend/src/domain/*.policy.js` |
| **Generality & information hiding** | `DateRange.overlaps()` models half-open `[start, end)` intervals normalized to UTC midnight | `backend/src/shared/date-range.js` |
| **Avoid pass-through methods** | `RoomInventoryService` and `GuestService` enforce validation, slug/email normalization, and status rules | `backend/src/services/room-inventory.service.js`, `backend/src/services/guest.service.js` |
| **Avoid interface duplication** | Single `Repository.search(criteria)` replaces near-duplicate `searchByX` methods | `backend/src/shared/repository.js`, `backend/src/repositories/*.repository.js` |
| **Decorators** | `LoggingRepositoryDecorator` and `CachingRepositoryDecorator` wrap any `Repository` without bloating core classes | `backend/src/repositories/*.decorator.js` |
| **Interface vs implementation** | `PaymentGateway` contract with `MockPaymentGateway` and `RealPaymentGateway`; `NotificationChannel` contract | `backend/src/domain/payment.gateway.js`, `backend/src/services/notification.service.js` |
| **Configuration parameters** | `checkInTime`, `checkOutTime`, `taxRate`, `cancellationWindowHours`, `currency`, `cacheTtlMs`, `paymentGatewayProvider` centralized with defaults | `backend/src/configs/hotel.config.js` |

---

## 4. Concurrency & Production Caveat (`ReservationService`)

- **Current implementation**: `ReservationService._withRoomLock(roomId, task)` uses an in-process per-room async mutex (released in a `finally` block) to serialize concurrent `reserve()` calls for the same room, re-checking `AvailabilityService.isAvailable()` inside the critical section and rolling back pending reservations if payment fails.
- **Limitation**: An in-process lock only coordinates requests within a single Node.js process; it does not prevent double booking across multiple horizontal server instances.
- **Production alternative**: Enforce atomicity at the database layer using a **MongoDB conditional write** (e.g., `findOneAndUpdate` with a non-overlapping date predicate) or a **unique compound index / multi-document transaction** on `(roomId, date)` slots.
