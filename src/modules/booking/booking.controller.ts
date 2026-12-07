import type { Request, Response } from "express";
import type { AuthUser } from "../../types";
import { bookingService } from "./booking.service";
import sendResponse from "../../utils/sendResponse";

const createBooking = async (req: Request, res: Response) => {
  const user = req.user as AuthUser;
  //   console.log(req.body);

  const result = await bookingService.createBookingIntoDB(user, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Tickets booked successfully",
    data: result.rows[0],
  });
};

const getUserBookings = async (req: Request, res: Response) => {
  const user = req.user as AuthUser;
  const result = await bookingService.getUserBookingsFromDB(user.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrived successfully",
    data: result.rows,
  });
};

const cancelBooking = async (req: Request, res: Response) => {
  const user = req.user as AuthUser;
  const bookingId = req.params.id;

  const result = await bookingService.cancelBookingFromDB(
    user,
    bookingId as string,
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings cancelled successfully",
    data: result.rows[0],
  });
};

export const bookingController = {
  createBooking,
  getUserBookings,
  cancelBooking,
};
