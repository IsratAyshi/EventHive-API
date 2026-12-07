import type { Request, Response } from "express";
import type { AuthUser } from "../../types";
import type { CreateBookingPayload } from "./booking.interface";
import { pool } from "../../db";
import { AppError } from "../../utils/AppError";

const createBookingIntoDB = async (
  user: AuthUser,
  bookingPayload: CreateBookingPayload,
) => {
  const findEvent = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [bookingPayload.event_id],
  );

  const event = findEvent.rows[0];
  if (!event) {
    throw new AppError("Event not found", 404);
  }
  if (event.organizer_id === user.id) {
    throw new AppError(
      "Organizers cannot book tickets for their own events",
      403,
    );
  }
  if (event.available_seats < bookingPayload.tickets_booked) {
    throw new AppError("Not enough available seats for the event", 400);
  }
  //   if (event.date <= new Date(){
  if (event.date.getTime() <= Date.now()) {
    throw new AppError("Event has already started", 400);
  }

  const eventPrice: number = Math.round(Number(event.price) * 100);
  const totalPrice: string = (
    (eventPrice * bookingPayload.tickets_booked) /
    100
  ).toFixed(2);

  await pool.query(
    `
    UPDATE events
    SET available_seats = available_seats - $1, updated_at = NOW()
    WHERE id = $2
  `,
    [bookingPayload.tickets_booked, event.id],
  );

  const result = await pool.query(
    `
    INSERT INTO bookings (event_id, attendee_id, tickets_booked, total_price, status)
    VALUES ($1, $2, $3, $4, 'confirmed')
    RETURNING *;
    `,
    [event.id, user.id, bookingPayload.tickets_booked, totalPrice],
  );
  return result;
};

const getUserBookingsFromDB = async (userId: number) => {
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
    [userId],
  );

  return result;
};

const cancelBookingFromDB = async (user: AuthUser, id: string) => {
  const findBooking = await pool.query(
    `
    SELECT * FROM bookings WHERE id = $1 
    `,
    [id],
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
    [booking.event_id],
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
    [id],
  );

  await pool.query(
    `
    UPDATE events
    SET available_seats = available_seats + $1, updated_at = NOW()
    WHERE id = $2
    `,
    [booking.tickets_booked, eventToCancel.id],
  );

  return result;
};

export const bookingService = {
  createBookingIntoDB,
  getUserBookingsFromDB,
  cancelBookingFromDB,
};
