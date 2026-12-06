import { Router } from "express";
import auth from "../../middleware/auth";
import { eventController } from "./event.controller";
import { USER_ROLE } from "../../types";

const router: Router = Router();

router.post("/", auth(USER_ROLE.organizer), eventController.createEvent);

router.get("/", eventController.getAllEvents);

router.get("/:id", eventController.getSingleEvent);

export const eventRoutes: Router = router;
