import type { NextFunction, Request, Response } from "express";
import type { Role } from "../types";
import sendResponse from "../utils/sendResponse";
import jwt, { type JwtPayload } from "jsonwebtoken";
import config from "../config";
import { pool } from "../db";

const auth = (...roles: Role[]) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const header: string | undefined = req.headers.authorization;

      if (!header) {
        return sendResponse(res, {
          statusCode: 401,
          success: false,
          message: "Unauthorized: token missing",
        });
      }

      const token: string = header.startsWith("Bearer ")
        ? header.slice(7).trim()
        : header.trim();

      if (!token) {
        return sendResponse(res, {
          statusCode: 401,
          success: false,
          message: "Unauthorized: token missing",
        });
      }

      const decode = jwt.verify(token, config.jwt_secret) as JwtPayload;

      // console.log(decode);

      const user = await pool.query(
        `
        SELECT * FROM users WHERE email=$1
      `,
        [decode.email],
      );

      if (user.rowCount === 0) {
        return sendResponse(res, {
          statusCode: 404,
          success: false,
          message: "User not found",
        });
      }

      if (roles.length && !roles.includes(user.rows[0].role)) {
        return sendResponse(res, {
          statusCode: 403,
          success: false,
          message: "Forbidden: insufficient permissions",
        });
      }

      req.user = decode;
      next();
    } catch (error) {
      next(error);
    }
  };
};

export default auth;
