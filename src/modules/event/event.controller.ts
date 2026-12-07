import type { Request, Response } from "express";
import sendResponse from "../../utils/sendResponse";
import { eventService } from "./event.service";
import type { AuthUser } from "../../types";

const createEvent = async (req: Request, res: Response) => {
  const user = req.user as AuthUser;
  // console.log(user);
  // try {
  const result = await eventService.createEventIntoDB(user.id, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Event created successfully",
    data: result.rows[0],
  });
  // } catch (error: any) {
  //   sendResponse(res, {
  //     statusCode: 500,
  //     success: false,
  //     message: error?.message,
  //     error: error,
  //   });
  // }
};

const getAllEvents = async (req: Request, res: Response) => {
  const queryParam: unknown = req.query.search; // unknown forces type safety, any doesnt

  const search: string | undefined =
    typeof queryParam === "string" && queryParam.trim() !== ""
      ? queryParam.trim()
      : undefined;

  const result = await eventService.getAllEventsFromDB(search);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Events retrieved successfully",
    data: result.rows,
  });
};

const getSingleEvent = async (req: Request, res: Response) => {
  const eventId = req.params.id;

  const result = await eventService.getSingleEventFromDB(eventId as string);

  if (result.rowCount === 0) {
    return sendResponse(res, {
      statusCode: 404,
      success: false,
      message: "Event not found",
    });
  }

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event retrieved successfully",
    data: result.rows[0],
  });
};

const updateEvent = async (req: Request, res: Response) => {
  const user = req.user as AuthUser;
  const eventId = req.params.id;

  // try {
  const result = await eventService.updateEventInDB(
    eventId as string,
    user,
    req.body,
  );

  if (result.rowCount === 0) {
    return sendResponse(res, {
      statusCode: 404,
      success: false,
      message: "Event not found",
    });
  }

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event updated successfully",
    data: result.rows[0],
  });
  // } catch (error: any) {
  //   sendResponse(res, {
  //     statusCode: 500,
  //     success: false,
  //     message: error?.message,
  //     error: error,
  //   });
  // }
};

const deleteEvent = async (req: Request, res: Response) => {
  const user = req.user as AuthUser;
  const eventId = req.params.id;

  const result = await eventService.deleteEventFromDB(eventId as string, user);

  if (result.rowCount === 0) {
    return sendResponse(res, {
      statusCode: 404,
      success: false,
      message: "Event not found",
    });
  }

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Event deleted successfully",
    // data: result.rows[0],
  });
};

export const eventController = {
  createEvent,
  getAllEvents,
  getSingleEvent,
  updateEvent,
  deleteEvent,
};
