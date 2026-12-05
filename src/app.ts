import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import { authRoutes } from "./modules/auth/auth.routes";

const app: Application = express();

app.use(express.json());

app.use("/api/v1/auth", authRoutes);

app.get("/", (req: Request, res: Response) => {
  // res.send("This is the root route");
  res.status(200).json({
    success: true,
    message: "This is the root route",
    author: "ASH",
  });
});

export default app;
