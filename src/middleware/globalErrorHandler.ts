import type { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

const globalErrorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ success: false, message: "Invalid JSON body" });
    return;
  }

  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    err.code === "23505"
  ) {
    res
      .status(409)
      .json({ success: false, message: "Resource already exists" });
    return;
  }

  console.error(err);
  res.status(500).json({ success: false, message: "Internal Server Error" });
};

export default globalErrorHandler;
