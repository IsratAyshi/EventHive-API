import { Router } from "express";
import { authController } from "./auth.controller";

const router: Router = Router();

// POST /api/v1/auth/signup
router.post("/signup", authController.signUp);

// POST /api/v1/auth/login
router.post("/login", authController.login);

export const authRoutes: Router = router;
