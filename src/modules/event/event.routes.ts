import { Router } from "express";
import auth from "../../middleware/auth";
import { eventController } from "./event.controller";

const router: Router = Router();

router.post("/", auth("organizer"), eventController.createEvent);

export const eventRoutes: Router = router;
