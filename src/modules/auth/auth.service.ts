import bcrypt from "bcryptjs";
import type { ILoginPayload, ISignupPayload } from "./auth.interface";
import { pool } from "../../db";
import { AppError } from "../../utils/AppError";
import config from "../../config";
import jwt, { type SignOptions } from "jsonwebtoken";

const signUpUserIntoDB = async (payload: ISignupPayload) => {
  const { name, email, password, role } = payload;

  const exists = await pool.query(`SELECT * FROM users WHERE email = $1`, [
    email,
  ]);

  if (exists.rows.length > 0) {
    throw new AppError(
      "User email already registered. Please use a different email.",
      409,
    );
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const result = await pool.query(
    `
        INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, COALESCE($4,'attendee')) RETURNING *;
    `,
    [name, email, hashedPassword, role],
  );

  delete result.rows[0].password;
  return result;
};

const loginUserIntoDB = async (payload: ILoginPayload) => {
  const { email, password } = payload;

  const user = await pool.query(`SELECT * FROM users WHERE email = $1`, [
    email,
  ]);

  if (user.rowCount === 0) {
    throw new AppError("Invalid email or password", 401);
  }

  const isPasswordMatched: boolean = await bcrypt.compare(
    password,
    user.rows[0].password,
  );

  if (!isPasswordMatched) {
    throw new AppError("Invalid email or password", 401);
  }

  const jwtPayload = {
    id: user.rows[0].id,
    name: user.rows[0].name,
    email: user.rows[0].email,
    role: user.rows[0].role,
  };

  const accessToken = jwt.sign(jwtPayload, config.jwt_secret, {
    expiresIn: config.jwt_expires_in as any,
  });

  return { accessToken, user: jwtPayload };
};

export const authService = {
  signUpUserIntoDB,
  loginUserIntoDB,
};
