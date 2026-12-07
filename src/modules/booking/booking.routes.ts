import { Router } from "express";
import { bookingController } from "./booking.controller";
import auth from "../../middleware/auth";
import { USER_ROLE } from "../../types";

const router: Router = Router();

router.post(
  "/",
  auth(USER_ROLE.organizer, USER_ROLE.attendee),
  bookingController.createBooking,
);

router.get(
  "/",
  auth(USER_ROLE.organizer, USER_ROLE.attendee),
  bookingController.getUserBookings,
);

router.patch(
  "/:id/cancel",
  auth(USER_ROLE.organizer, USER_ROLE.attendee),
  bookingController.cancelBooking,
);

export const bookingRoutes: Router = router;
