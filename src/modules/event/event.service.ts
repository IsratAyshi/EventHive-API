import { pool } from "../../db";
import type { AuthUser } from "../../types";
import { AppError } from "../../utils/AppError";
import type { CreateEventPayload, UpdateEventPayload } from "./event.interface";

const createEventIntoDB = async (
  organizerId: number,
  eventPayload: CreateEventPayload,
) => {
  const { title, description, category, date, location, total_seats, price } =
    eventPayload;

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
      organizerId,
    ],
  );

  return result;
};

const getAllEventsFromDB = async (search?: string) => {
  if (search) {
    const escapedSearch = search.replace(/[%_\\]/g, "\\$&");

    const result = await pool.query(
      `
    SELECT * FROM events
    WHERE title ILIKE $1 OR description ILIKE $1
    ORDER BY created_at DESC, id DESC
    `,
      [`%${escapedSearch}%`],
    );
    return result;
  }
  const result = await pool.query(
    `SELECT * FROM events ORDER BY created_at DESC, id DESC`,
  );
  return result;
};

const getSingleEventFromDB = async (id: string) => {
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
    [id],
  );
  return result;
};

const updateEventInDB = async (
  id: string,
  user: AuthUser,
  eventPayload: UpdateEventPayload,
) => {
  const findEvent = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [id],
  );

  const event = findEvent.rows[0];
  if (!event) {
    throw new AppError("Event not found", 404);
  }

  if (event.organizer_id !== user.id) {
    throw new AppError("Forbidden: You can only update your own events", 403);
  }

  const sets: string[] = [];
  const values: any[] = [];

  const fields = [
    "title",
    "description",
    "category",
    "date",
    "location",
    "total_seats",
    "price",
  ] as const;

  for (const field of fields) {
    const value = eventPayload[field];
    if (value !== undefined) {
      values.push(value);
      sets.push(`${field} = $${values.length}`);
    }
  }

  if (eventPayload.total_seats !== undefined) {
    const soldResult = await pool.query(
      `
      SELECT COALESCE(SUM(tickets_booked), 0)::int AS sold_seats
      FROM bookings
      WHERE event_id = $1 AND status = 'confirmed'
      `,
      [id],
    );
    const soldSeats = Number(soldResult.rows[0]?.sold_seats ?? 0);
    const availableSeats = Number(eventPayload.total_seats - soldSeats);

    if (availableSeats < 0) {
      throw new AppError(
        "total_seats cannot be lower than the number of tickets sold",
        400,
      );
    }

    values.push(availableSeats);
    sets.push(`available_seats = $${values.length}`);
  }
  sets.push("updated_at = NOW()");

  values.push(id); // id => $values.length

  const result = await pool.query(
    `
      UPDATE events
      SET ${sets.join(", ")}
      WHERE id = $${values.length}
      RETURNING *;

      `,
    values,
  );

  return result;
};

const deleteEventFromDB = async (id: string, user: AuthUser) => {
  const findEvent = await pool.query(
    `
    SELECT * FROM events WHERE id = $1
    `,
    [id],
  );

  const event = findEvent.rows[0];
  if (!event) {
    throw new AppError("Event not found", 404);
  }

  if (event.organizer_id !== user.id) {
    throw new AppError(
      "Forbidden: You do not have permission to delete this event",
      403,
    );
  }

  const isConfirmed = await pool.query(
    `
    SELECT 1 FROM bookings WHERE event_id = $1 AND status = 'confirmed' LIMIT 1
    `,
    [id],
  );
  if (isConfirmed.rows.length > 0) {
    throw new AppError(
      "Cannot delete an event that has confirmed bookings",
      400,
    );
  }

  const result = await pool.query(
    `
    DELETE FROM events WHERE id = $1
    `,
    [id],
  );
  return result;
};

export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
  updateEventInDB,
  deleteEventFromDB,
};
