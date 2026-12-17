<?php
/**
 * DINI M3AK — REST API routes.
 * All paths are relative to /api (the front controller strips nothing:
 * the router receives the path beginning with /api).
 */

$router = new Router();

// ---------------- Public ----------------
$router->get('/api/public/stats', [PublicController::class, 'stats']);
$router->get('/api/public/institutions', [PublicController::class, 'institutions']);
$router->get('/api/public/trips', [PublicController::class, 'trips']);
$router->get('/api/public/trips/{id}', [PublicController::class, 'trip']);
$router->get('/api/public/routes', [PublicController::class, 'routes']);
$router->get('/api/public/drivers/{id}', [PublicController::class, 'driver']);
$router->post('/api/public/contact', [PublicController::class, 'contact']);
$router->get('/api/public/settings', [PublicController::class, 'settings']);

// ---------------- Auth ----------------
$router->post('/api/auth/register', [AuthController::class, 'register']);
$router->post('/api/auth/login', [AuthController::class, 'login']);
$router->post('/api/auth/verify-email', [AuthController::class, 'verifyEmail']);
$router->post('/api/auth/resend-verification', [AuthController::class, 'resendVerification']);
$router->post('/api/auth/forgot-password', [AuthController::class, 'forgotPassword']);
$router->post('/api/auth/reset-password', [AuthController::class, 'resetPassword']);
$router->get('/api/auth/me', [AuthController::class, 'me']);
$router->post('/api/auth/logout', [AuthController::class, 'logout']);

// ---------------- Profile ----------------
$router->get('/api/profile', [ProfileController::class, 'show']);
$router->put('/api/profile', [ProfileController::class, 'update']);
$router->post('/api/profile/photo', [ProfileController::class, 'uploadPhoto']);
$router->delete('/api/profile/photo', [ProfileController::class, 'deletePhoto']);
$router->post('/api/profile/password', [ProfileController::class, 'changePassword']);
$router->post('/api/profile/driver-application', [ProfileController::class, 'driverApplication']);
$router->get('/api/profile/reports', [ProfileController::class, 'myReports']);
$router->delete('/api/profile', [ProfileController::class, 'deleteAccount']);

// ---------------- Vehicles ----------------
$router->get('/api/vehicles', [VehicleController::class, 'index']);
$router->post('/api/vehicles', [VehicleController::class, 'store']);
$router->put('/api/vehicles/{id}', [VehicleController::class, 'update']);
$router->post('/api/vehicles/{id}/photo', [VehicleController::class, 'photo']);
$router->patch('/api/vehicles/{id}/toggle', [VehicleController::class, 'toggle']);
$router->delete('/api/vehicles/{id}', [VehicleController::class, 'destroy']);

// ---------------- Trips ----------------
$router->get('/api/trips', [TripController::class, 'index']);
$router->get('/api/trips/{id}', [TripController::class, 'show']);
$router->post('/api/trips', [TripController::class, 'store']);
$router->put('/api/trips/{id}', [TripController::class, 'update']);
$router->patch('/api/trips/{id}/cancel', [TripController::class, 'cancel']);
$router->patch('/api/trips/{id}/start', [TripController::class, 'start']);
$router->patch('/api/trips/{id}/complete', [TripController::class, 'complete']);
$router->post('/api/trips/{id}/reservations', [ReservationController::class, 'store']);

// ---------------- Player (passenger) ----------------
$router->get('/api/reservations', [ReservationController::class, 'index']);
$router->get('/api/reservations/to-review', [ReservationController::class, 'toReview']);
$router->get('/api/reservations/{id}', [ReservationController::class, 'show']);
$router->patch('/api/reservations/{id}/cancel', [ReservationController::class, 'cancel']);
$router->post('/api/reservations/{id}/review', [ReservationController::class, 'review']);
$router->post('/api/reservations/{id}/report', [ReservationController::class, 'report']);
$router->post('/api/reservations/{id}/vehicle-confirmation', [ReservationController::class, 'confirmVehicle']);

// ---------------- Driver ----------------
$router->get('/api/driver/dashboard', [DriverController::class, 'dashboard']);
$router->get('/api/driver/trips', [DriverController::class, 'trips']);
$router->get('/api/driver/requests', [DriverController::class, 'requests']);
$router->get('/api/driver/reviews', [DriverController::class, 'reviews']);
$router->get('/api/driver/trips/{id}/reservations', [DriverController::class, 'tripReservations']);
$router->patch('/api/driver/reservations/{id}/accept', [DriverController::class, 'accept']);
$router->patch('/api/driver/reservations/{id}/reject', [DriverController::class, 'reject']);

// ---------------- Reviews ----------------
$router->get('/api/users/{id}/reviews', [ReviewController::class, 'forUser']);

// ---------------- Notifications ----------------
$router->get('/api/notifications', [NotificationController::class, 'index']);
$router->get('/api/notifications/unread-count', [NotificationController::class, 'unreadCount']);
$router->patch('/api/notifications/read-all', [NotificationController::class, 'readAll']);
$router->patch('/api/notifications/{id}/read', [NotificationController::class, 'read']);
$router->delete('/api/notifications/{id}', [NotificationController::class, 'destroy']);

// ---------------- Establishment admin ----------------
$router->get('/api/admin/dashboard', [AdminController::class, 'dashboard']);
$router->get('/api/admin/users', [AdminController::class, 'users']);
$router->get('/api/admin/users/{id}', [AdminController::class, 'user']);
$router->patch('/api/admin/users/{id}/status', [AdminController::class, 'setUserStatus']);
$router->patch('/api/admin/users/{id}/roles', [AdminController::class, 'setUserRole']);
$router->get('/api/admin/drivers', [AdminController::class, 'drivers']);
$router->patch('/api/admin/drivers/{id}/verify', [AdminController::class, 'verifyDriver']);
$router->patch('/api/admin/drivers/{id}/reject', [AdminController::class, 'rejectDriver']);
$router->get('/api/admin/vehicles', [AdminController::class, 'vehicles']);
$router->patch('/api/admin/vehicles/{id}/verify', [AdminController::class, 'verifyVehicle']);
$router->get('/api/admin/trips', [AdminController::class, 'trips']);
$router->patch('/api/admin/trips/{id}/cancel', [AdminController::class, 'cancelTrip']);
$router->get('/api/admin/reservations', [AdminController::class, 'reservations']);
$router->get('/api/admin/reports', [AdminController::class, 'reports']);
$router->patch('/api/admin/reports/{id}', [AdminController::class, 'updateReport']);
$router->get('/api/admin/reviews', [AdminController::class, 'reviews']);
$router->patch('/api/admin/reviews/{id}/moderate', [AdminController::class, 'moderateReview']);
$router->get('/api/admin/audit', [AdminController::class, 'audit']);
$router->get('/api/admin/institution', [AdminController::class, 'institution']);
$router->put('/api/admin/institution', [AdminController::class, 'updateInstitution']);
$router->post('/api/admin/announcements', [AdminController::class, 'broadcast']);

// ---------------- Admin global (platform) ----------------
// L'ADMIN global gere toute la plateforme.
$router->get('/api/admin/institutions', [SuperAdminController::class, 'institutions']);
$router->post('/api/admin/institutions', [SuperAdminController::class, 'storeInstitution']);
$router->get('/api/admin/institutions/{id}', [SuperAdminController::class, 'institution']);
$router->put('/api/admin/institutions/{id}', [SuperAdminController::class, 'updateInstitution']);
$router->patch('/api/admin/institutions/{id}/toggle', [SuperAdminController::class, 'toggleInstitution']);
$router->get('/api/admin/settings', [SuperAdminController::class, 'settings']);
$router->put('/api/admin/settings', [SuperAdminController::class, 'updateSettings']);
$router->get('/api/admin/messages', [SuperAdminController::class, 'contacts']);
$router->patch('/api/admin/messages/{id}', [SuperAdminController::class, 'updateContact']);

return $router;
