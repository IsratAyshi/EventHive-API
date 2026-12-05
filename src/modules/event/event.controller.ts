import type { Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import { eventService } from "./event.service";
import type { AuthUser } from "../../types";

const createEvent = async (req: Request, res: Response) => {
  const user = req.user as AuthUser;
  // console.log(user);
  try {
    const result = await eventService.createEventIntoDB(user.id, req.body);

    sendResponse(res, {
      statusCode: 201,
      success: true,
      message: "Event created successfully",
      data: result.rows[0],
    });
  } catch (error: any) {
    sendResponse(res, {
      statusCode: 500,
      success: false,
      message: error?.message,
      error: error,
    });
  }
};

export const eventController = {
  createEvent,
};
