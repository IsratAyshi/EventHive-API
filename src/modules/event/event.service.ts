import { pool } from "../../db";
import type { CreateEventPayload } from "./event.interface";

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

export const eventService = {
  createEventIntoDB,
  getAllEventsFromDB,
  getSingleEventFromDB,
};
