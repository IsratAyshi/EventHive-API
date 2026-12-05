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

export const eventService = {
  createEventIntoDB,
};
