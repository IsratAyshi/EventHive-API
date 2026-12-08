
      import { createRequire } from 'module';
      const require = createRequire(import.meta.url);
    

// src/app.ts
import express from "express";

// src/modules/auth/auth.routes.ts
import { Router } from "express";

// src/modules/auth/auth.service.ts
import bcrypt from "bcryptjs";

// src/db/index.ts
import { Pool } from "pg";

// src/config/index.ts
import dotenv from "dotenv";
import path from "path";
dotenv.config({
  path: path.join(process.cwd(), ".env")
});
var config = {
  port: process.env.PORT || 3e3,
  connection_string: process.env.DATABASE_URL,
  jwt_secret: process.env.JWT_SECRET,
  // refresh_secret: process.env.JWT_REFRESH_SECRET as string,
  jwt_expires_in: process.env.JWT_EXPIRES_IN
};
var config_default = config;

// src/db/index.ts
var pool = new Pool({
  connectionString: config_default.connection_string
});
var initDB = async () => {
  try {
    await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            name VARCHAR(255) NOT NULL,
            email VARCHAR(255) NOT NULL UNIQUE,
            password TEXT NOT NULL,
            role VARCHAR(20) NOT NULL DEFAULT 'attendee' CHECK (role IN ('attendee', 'organizer')),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(100) NOT NULL,
        date TIMESTAMPTZ NOT NULL,
        location VARCHAR(255) NOT NULL,
        total_seats INTEGER NOT NULL CHECK (total_seats > 0),
        available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
        price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
        organizer_id INTEGER NOT NULL REFERENCES users(id),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CONSTRAINT available_not_above_total CHECK (available_seats <= total_seats)
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS bookings (
        id SERIAL PRIMARY KEY,
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
        attendee_id INTEGER NOT NULL REFERENCES users(id),
        tickets_booked INTEGER NOT NULL CHECK (tickets_booked > 0),
        total_price NUMERIC(10, 2) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    console.log("Database connected!!");
  } catch (error) {
    console.log(error);
  }
};

// src/utils/AppError.ts
var AppError = class _AppError extends Error {
  statusCode;
  errors;
  constructor(message, statusCode, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Object.setPrototypeOf(this, _AppError.prototype);
  }
};

// src/modules/auth/auth.service.ts
import jwt from "jsonwebtoken";
var signUpUserIntoDB = async (payload) => {
  const { name, email, password, role } = payload;
  const exists = await pool.query(`SELECT * FROM users WHERE email = $1`, [
    email
  ]);
  if (exists.rows.length > 0) {
    throw new AppError(
      "User email already registered. Please use a different email.",
      409
    );
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `
        INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, COALESCE($4,'attendee')) RETURNING *;
    `,
    [name, email, hashedPassword, role]
  );
  delete result.rows[0].password;
  return result;
};
var loginUserIntoDB = async (payload) => {
  const { email, password } = payload;
  const user = await pool.query(`SELECT * FROM users WHERE email = $1`, [
    email
  ]);
  if (user.rowCount === 0) {
    throw new AppError("Invalid email or password", 401);
  }
  const isPasswordMatched = await bcrypt.compare(
    password,
    user.rows[0].password
  );
  if (!isPasswordMatched) {
    throw new AppError("Invalid email or password", 401);
  }
  const jwtPayload = {
    id: user.rows[0].id,
    name: user.rows[0].name,
    email: user.rows[0].email,
    role: user.rows[0].role
  };
  const accessToken = jwt.sign(jwtPayload, config_default.jwt_secret, {
    expiresIn: config_default.jwt_expires_in
  });
  return { accessToken, user: jwtPayload };
};
var authService = {
  signUpUserIntoDB,
  loginUserIntoDB
};

// src/utils/sendResponse.ts
var sendResponse = (res, data) => {
  res.status(data.statusCode).json({
    success: data.success,
    message: data.message,
    data: data.data,
    error: data.error
  });
};
var sendResponse_default = sendResponse;

// src/modules/auth/auth.controller.ts
var signUp = async (req, res) => {
  const result = await authService.signUpUserIntoDB(req.body);
  sendResponse_default(res, {
    statusCode: 201,
    success: true,
    message: "User registered successfully",
    data: result.rows[0]
  });
};
var login = async (req, res) => {
  const result = await authService.loginUserIntoDB(req.body);
  sendResponse_default(res, {
    statusCode: 200,
    success: true,
    message: "Login successful",
    data: result
  });
};
var authController = {
  signUp,
  login
};

// src/modules/auth/auth.routes.ts
var router = Router();
router.post("/signup", authController.signUp);
router.post("/login", authController.login);
var authRoutes = router;

// src/modules/event/event.routes.ts
import { Router as Router2 } from "express";

// src/middleware/auth.ts
import jwt2 from "jsonwebtoken";
var auth = (...roles) => {
  return async (req, res, next) => {
    try {
      const header = req.headers.authorization;
      if (!header) {
        return sendResponse_default(res, {
          statusCode: 401,
          success: false,
          message: "Unauthorized: token missing"
        });
      }
      const token = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
      if (!token) {
        return sendResponse_default(res, {
          statusCode: 401,
          success: false,
          message: "Unauthorized: token missing"
        });
      }
      const decode = jwt2.verify(token, config_default.jwt_secret);
      const user = await pool.query(
        `
        SELECT * FROM users WHERE email=$1
      `,
        [decode.email]
      );
      if (user.rowCount === 0) {
        return sendResponse_default(res, {
          statusCode: 404,
          success: false,
          message: "User not found"
        });
      }
      if (roles.length && !roles.includes(user.rows[0].role)) {
        return sendResponse_default(res, {
          statusCode: 403,
          success: false,
          message: "Forbidden: insufficient permissions"
        });
      }
      req.user = decode;
      next();
    } catch (error) {
      next(error);
    }
  };
};
var auth_default = auth;

// src/modules/event/event.service.ts
var createEventIntoDB = async (organizerId, eventPayload) => {
  const { title, description, category, date, location, total_seats, price } = eventPayload;
  const available_seats = total_seats;
  const result = await pool.query(
    `
    INSERT INTO events
       (title, description, category, date, location, total_seats, available_seats, price, organizer_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *
    `,
    [
      title,
      description,
      category,
      date,
      location,
      total_seats,
      available_seats,
      price,
      organizerId
    ]
  );
  return result;
};
var getAllEventsFromDB = async (search) => {
  if (search) {
    const escapedSearch = search.replace(/[%_\\]/g, "\\$&");
    const result2 = await pool.query(
      `
    SELECT * FROM events
    WHERE title ILIKE $1 OR description ILIKE $1
    ORDER BY created_at DESC, id DESC
    `,
      [`%${escapedSearch}%`]
    );
    return result2;
  }
  const result = await pool.query(
    `SELECT * FROM events ORDER BY created_at DESC, id DESC`
  );
  return result;
};
var getSingleEventFromDB = async (id) => {
  const result = await pool.query(
    `
    SELECT e.*, 
    json_build_object(
      'id', u.id, 
      'name', u.name, 
      'email', u.email
      ) AS organizer
    FROM events e
    JOIN users u ON e.organizer_id = u.id
    WHERE e.id = $1
    `,
    [id]
  );
  return result;
};
var updateEventInDB = async (id, user, eventPayload) => {
  const findEvent = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [id]
  );
  const event = findEvent.rows[0];
  if (!event) {
    throw new AppError("Event not found", 404);
  }
  if (event.organizer_id !== user.id) {
    throw new AppError("Forbidden: You can only update your own events", 403);
  }
  const sets = [];
  const values = [];
  const fields = [
    "title",
    "description",
    "category",
    "date",
    "location",
    "total_seats",
    "price"
  ];
  for (const field of fields) {
    const value = eventPayload[field];
    if (value !== void 0) {
      values.push(value);
      sets.push(`${field} = $${values.length}`);
    }
  }
  if (eventPayload.total_seats !== void 0) {
    const soldResult = await pool.query(
      `
      SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold_seats
      FROM bookings
      WHERE event_id = $1 AND status = 'confirmed'
      `,
      [id]
    );
    const soldSeats = Number(soldResult.rows[0]?.sold_seats ?? 0);
    const availableSeats = Number(eventPayload.total_seats - soldSeats);
    if (availableSeats < 0) {
      throw new AppError(
        "total_seats cannot be lower than the number of tickets sold",
        400
      );
    }
    values.push(availableSeats);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push("updated_at = NOW()");
  values.push(id);
  const result = await pool.query(
    `
      UPDATE events
      SET ${sets.join(", ")}
      WHERE id = $${values.length}
      RETURNING *;

      `,
    values
  );
  return result;
};
var deleteEventFromDB = async (id, user) => {
  const findEvent = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [id]
  );
  const event = findEvent.rows[0];
  if (!event) {
    throw new AppError("Event not found", 404);
  }
  if (event.organizer_id !== user.id) {
    throw new AppError(
      "Forbidden: You do not have permission to delete this event",
      403
    );
  }
  const isConfirmed = await pool.query(
    `
    SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1
    `,
    [id]
  );
  if (isConfirmed.rows.length > 0) {
    throw new AppError(
      "Cannot delete an event that has confirmed bookings",
      400
    );
  }
  const result = await pool.query(
    `
    DELETE FROM events WHERE id = $1
    `,
    [id]
  );
  return result;
};
var eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventInDB,
  deleteEventFromDB
};

// src/modules/event/event.controller.ts
var createEvent = async (req, res) => {
  const user = req.user;
  const result = await eventService.createEventIntoDB(user.id, req.body);
  sendResponse_default(res, {
    statusCode: 201,
    success: true,
    message: "Event created successfully",
    data: result.rows[0]
  });
};
var getAllEvents = async (req, res) => {
  const queryParam = req.query.search;
  const search = typeof queryParam === "string" && queryParam.trim() !== "" ? queryParam.trim() : void 0;
  const result = await eventService.getAllEventsFromDB(search);
  sendResponse_default(res, {
    statusCode: 200,
    success: true,
    message: "Events retrieved successfully",
    data: result.rows
  });
};
var getSingleEvent = async (req, res) => {
  const eventId = req.params.id;
  const result = await eventService.getSingleEventFromDB(eventId);
  if (result.rowCount === 0) {
    return sendResponse_default(res, {
      statusCode: 404,
      success: false,
      message: "Event not found"
    });
  }
  sendResponse_default(res, {
    statusCode: 200,
    success: true,
    message: "Event retrieved successfully",
    data: result.rows[0]
  });
};
var updateEvent = async (req, res) => {
  const user = req.user;
  const eventId = req.params.id;
  const result = await eventService.updateEventInDB(
    eventId,
    user,
    req.body
  );
  if (result.rowCount === 0) {
    return sendResponse_default(res, {
      statusCode: 404,
      success: false,
      message: "Event not found"
    });
  }
  sendResponse_default(res, {
    statusCode: 200,
    success: true,
    message: "Event updated successfully",
    data: result.rows[0]
  });
};
var deleteEvent = async (req, res) => {
  const user = req.user;
  const eventId = req.params.id;
  const result = await eventService.deleteEventFromDB(eventId, user);
  if (result.rowCount === 0) {
    return sendResponse_default(res, {
      statusCode: 404,
      success: false,
      message: "Event not found"
    });
  }
  sendResponse_default(res, {
    statusCode: 200,
    success: true,
    message: "Event deleted successfully",
    data: null
  });
};
var eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent
};

// src/types/index.ts
var USER_ROLE = {
  attendee: "attendee",
  organizer: "organizer"
};

// src/modules/event/event.routes.ts
var router2 = Router2();
router2.post("/", auth_default(USER_ROLE.organizer), eventController.createEvent);
router2.get("/", eventController.getAllEvents);
router2.get("/:id", eventController.getSingleEvent);
router2.patch("/:id", auth_default(USER_ROLE.organizer), eventController.updateEvent);
router2.delete("/:id", auth_default(USER_ROLE.organizer), eventController.deleteEvent);
var eventRoutes = router2;

// src/middleware/globalErrorHandler.ts
var globalErrorHandler = (err, req, res, next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...err.errors ? { errors: err.errors } : {}
    });
    return;
  }
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ success: false, message: "Invalid JSON body" });
    return;
  }
  if (typeof err === "object" && err !== null && "code" in err && err.code === "23505") {
    res.status(409).json({ success: false, message: "Resource already exists" });
    return;
  }
  console.error(err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};
var globalErrorHandler_default = globalErrorHandler;

// src/modules/booking/booking.routes.ts
import { Router as Router3 } from "express";

// src/modules/booking/booking.service.ts
var createBookingIntoDB = async (user, bookingPayload) => {
  const findEvent = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [bookingPayload.event_id]
  );
  const event = findEvent.rows[0];
  if (!event) {
    throw new AppError("Event not found", 404);
  }
  if (event.organizer_id === user.id) {
    throw new AppError(
      "Organizers cannot book tickets for their own events",
      403
    );
  }
  if (event.available_seats < bookingPayload.tickets_booked) {
    throw new AppError("Not enough available seats for the event", 400);
  }
  if (event.date.getTime() <= Date.now()) {
    throw new AppError("Event has already started", 400);
  }
  const eventPrice = Math.round(Number(event.price) * 100);
  const totalPrice = (eventPrice * bookingPayload.tickets_booked / 100).toFixed(2);
  await pool.query(
    `
    UPDATE events
    SET available_seats = available_seats - $1, updated_at = NOW()
    WHERE id = $2
  `,
    [bookingPayload.tickets_booked, event.id]
  );
  const result = await pool.query(
    `
    INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
    VALUES ($1, $2, $3, $4, 'confirmed')
    RETURNING *;
    `,
    [event.id, user.id, bookingPayload.tickets_booked, totalPrice]
  );
  return result;
};
var getUserBookingsFromDB = async (userId) => {
  const result = await pool.query(
    `
    SELECT b.id,
    json_build_object(
    'id', e.id,
    'title', e.title,
    'date', e.date,
    'location', e.location
    ) AS event,
    b.tickets_booked,
    b.total_price,
    b.status,
    b.created_at
    FROM bookings b
    JOIN events e ON b.event_id = e.id
    WHERE b.attendee_id = $1
    ORDER BY b.created_at DESC, b.id DESC
    `,
    [userId]
  );
  return result;
};
var cancelBookingFromDB = async (user, id) => {
  const findBooking = await pool.query(
    `
    SELECT * FROM bookings WHERE id = $1 
    `,
    [id]
  );
  const booking = findBooking.rows[0];
  if (!booking) {
    throw new AppError("Booking not found", 404);
  }
  if (booking.attendee_id !== user.id) {
    throw new AppError("This booking belongs to another user", 403);
  }
  if (booking.status === "cancelled") {
    throw new AppError("Booking is already cancelled", 409);
  }
  const EventResult = await pool.query(
    `
    SELECT * FROM events WHERE id = $1 
    `,
    [booking.event_id]
  );
  const eventToCancel = EventResult.rows[0];
  if (!eventToCancel) {
    throw new AppError("Event not found", 404);
  }
  if (eventToCancel.date.getTime() <= Date.now()) {
    throw new AppError("Event has already started", 400);
  }
  const result = await pool.query(
    `
    UPDATE bookings 
    SET status = 'cancelled', updated_at = NOW()  
    WHERE id = $1 
    RETURNING * 
    `,
    [id]
  );
  await pool.query(
    `
    UPDATE events
    SET available_seats = available_seats + $1, updated_at = NOW()
    WHERE id = $2
    `,
    [booking.tickets_booked, eventToCancel.id]
  );
  return result;
};
var bookingService = {
  createBookingIntoDB,
  getUserBookingsFromDB,
  cancelBookingFromDB
};

// src/modules/booking/booking.controller.ts
var createBooking = async (req, res) => {
  const user = req.user;
  const result = await bookingService.createBookingIntoDB(user, req.body);
  sendResponse_default(res, {
    statusCode: 201,
    success: true,
    message: "Tickets booked successfully",
    data: result.rows[0]
  });
};
var getUserBookings = async (req, res) => {
  const user = req.user;
  const result = await bookingService.getUserBookingsFromDB(user.id);
  sendResponse_default(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data: result.rows
  });
};
var cancelBooking = async (req, res) => {
  const user = req.user;
  const bookingId = req.params.id;
  const result = await bookingService.cancelBookingFromDB(
    user,
    bookingId
  );
  sendResponse_default(res, {
    statusCode: 200,
    success: true,
    message: "Booking cancelled successfully",
    data: result.rows[0]
  });
};
var bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking
};

// src/modules/booking/booking.routes.ts
var router3 = Router3();
router3.post(
  "/",
  auth_default(USER_ROLE.organizer, USER_ROLE.attendee),
  bookingController.createBooking
);
router3.get(
  "/",
  auth_default(USER_ROLE.organizer, USER_ROLE.attendee),
  bookingController.getUserBookings
);
router3.patch(
  "/:id/cancel",
  auth_default(USER_ROLE.organizer, USER_ROLE.attendee),
  bookingController.cancelBooking
);
var bookingRoutes = router3;

// src/app.ts
var app = express();
app.use(express.json());
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "This is the root route",
    author: "ASH"
  });
});
app.use(globalErrorHandler_default);
var app_default = app;

// src/server.ts
var main = async () => {
  await initDB();
  app_default.listen(config_default.port, () => {
    console.log(`The Server is running on port ${config_default.port}`);
  });
};
main();
//# sourceMappingURL=server.js.map