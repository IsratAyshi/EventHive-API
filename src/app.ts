import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import { authRoutes } from "./modules/auth/auth.routes";
import { eventRoutes } from "./modules/event/event.routes";
import globalErrorHandler from "./middleware/globalErrorHandler";

const app: Application = express();

app.use(express.json());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);

app.get("/", (req: Request, res: Response) => {
  // res.send("This is the root route");
  res.status(200).json({
    success: true,
    message: "This is the root route",
    author: "ASH",
  });
});

app.use(globalErrorHandler);

export default app;
