# EventHive API

​
A REST API for discovering events and booking tickets. EventHive supports attendee and organizer accounts, JWT authentication, event management, ticket inventory, and booking cancellation. It is built with a feature-based, layered architecture using Express and PostgreSQL.
​

- **Live deployment:** https://event-hive-dusky.vercel.app/
- **Repository:** https://github.com/IsratAyshi/EventHive-API
- **Interview videos:** https://drive.google.com/drive/folders/13AyI9hhEjk1xpEJOToPT5A8qRs6Ay0Jt?usp=sharing
  ​

## Contents

​

- [Features](#features)
- [Technology stack](#technology-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [API documentation](#api-documentation)
- [Project structure](#project-structure)
- [Assignment compliance notes](#assignment-compliance-notes)
  ​

## Features

​

- Account registration and login with hashed passwords and JWT authentication.
- Public event browsing, event details, and case-insensitive title/description search.
- Organizer-only event creation, updates, and deletion, with ownership checks.
- Ticket booking and cancellation for authenticated users, with available-seat tracking.
- Booking history for the signed-in user.
- PostgreSQL queries using the native `pg` driver and parameterized values.
  ​

## Technology stack

​

- Node.js, TypeScript, Express 5
- PostgreSQL and `pg` connection pooling
- `bcryptjs` and `jsonwebtoken`
- `dotenv`, `tsx`, and `tsup`
- Vercel deployment
  ​

## Getting started

​

### Prerequisites

​

- Node.js 22 or 24 and npm
- A PostgreSQL database (local or hosted)
- Git
  ​

### Installation and startup

​

1. Clone the repository and install dependencies:
   ​
   ```bash
   git clone https://github.com/IsratAyshi/EventHive-API.git
   cd EventHive-API
   npm install
   ```
   ​
2. Copy the example configuration and edit `.env`:
   ​
   ```bash
   cp .env.example .env
   ```
   ​
   On Windows Command Prompt, use `copy .env.example .env` instead. Set a working PostgreSQL connection string, a strong JWT secret, and a token expiry. See [Environment variables](#environment-variables).
   ​
3. Start the development server:
   ​
   ```bash
   npm run dev
   ```
   ​
   The API defaults to `http://localhost:3000`. On local startup, `initDB()` attempts to create the `users`, `events`, and `bookings` tables if they do not already exist. The database account must have permission to create tables. Initialization errors are logged, so check the server output if the database connection or table creation fails.
   ​
4. For a production build:
   ​
   ```bash
   npm run build
   npm start
   ```
   ​
   The root route can be used as a basic server check:
   ​

```bash
curl http://localhost:3000/
```

​

```json
{
  "success": true,
  "message": "This is the root route",
  "author": "ASH"
}
```

​
There is currently no automated test suite configured; `npm test` is a placeholder that exits with an error.
​

## Environment variables

​
The repository includes `.env.example`. Copy it to `.env`, fill in your own values, and never commit `.env` or real credentials. The variables are:
​
| Variable | Purpose | Example |
| --- | --- | --- |
| `PORT` | Local server port; defaults to `3000` | `3000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require` |
| `JWT_SECRET` | Secret used to sign and verify access tokens | `replace-with-a-long-random-secret` |
| `JWT_EXPIRES_IN` | Access-token lifetime | `7d` |
​
Example `.env` for a hosted PostgreSQL provider:

```dotenv
PORT=3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?sslmode=require
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d
```

​
**Review of the existing `.env.example`:** It lists the variables read by the configuration and uses placeholders rather than real secrets. However, its database URL combines `sslmode=false` with `channel_binding=require`. For Neon or another hosted provider, replace that URL with the connection string supplied by your provider, typically using TLS (`sslmode=require`); use any channel-binding setting only if your provider and client configuration support it.
​

## API documentation

​

### Base URL

​

```text
Production: https://event-hive-dusky.vercel.app/api/v1
Local:      http://localhost:3000/api/v1
```

​
Send JSON request bodies with `Content-Type: application/json`. Protected routes accept either of these headers, using the `data.accessToken` returned by login:
​

```text
Authorization: Bearer <JWT_TOKEN>
Authorization: <JWT_TOKEN>
```

​
**Roles:** `attendee` accounts can browse events and manage their own bookings. `organizer` accounts can do the same and manage their own events, but cannot book tickets for events they organize.
​

### Response conventions

​
Successful operations generally return:
​

```json
{
  "success": true,
  "message": "Operation description",
  "data": {}
}
```

​
The `data` field may be an object or an array. The current delete-event response omits `data`. Error responses generally have this shape:
​

```json
{
  "success": false,
  "message": "Event not found"
}
```

​
Responses use `200` for successful reads, updates, and deletion; `201` for creation; `401` for missing authorization or invalid login credentials; `403` for insufficient permissions; `404` for missing resources; `409` for conflicts; and `400` for explicitly handled business-rule errors. All other responses use `500` for internal server errors.
​

### Endpoint overview

​
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/signup` | Public | Register an account |
| `POST` | `/auth/login` | Public | Log in and receive an access token |
| `POST` | `/events` | Organizer | Create an event |
| `GET` | `/events` | Public | List or search events |
| `GET` | `/events/:id` | Public | Get an event and organizer details |
| `PATCH` | `/events/:id` | Event owner | Update an event |
| `DELETE` | `/events/:id` | Event owner | Delete an event without confirmed bookings |
| `POST` | `/bookings` | Authenticated | Book tickets |
| `GET` | `/bookings` | Authenticated | List your bookings |
| `PATCH` | `/bookings/:id/cancel` | Booking owner | Cancel a booking |
​


Paths below are relative to the base URL. Examples are illustrative; IDs, timestamps, and tokens vary. PostgreSQL `NUMERIC` values such as `price` and `total_price` are returned as strings.
​

### 1. Register a user

​
**`POST /auth/signup`** · Public
​
Request body (`role` is optional and defaults to `attendee`; allowed roles are `attendee` and `organizer`):
​

```json
{
  "name": "Sarah Connor",
  "email": "sarah@example.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

​
**Success: `201 Created`**
​

```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "id": 1,
    "name": "Sarah Connor",
    "email": "sarah@example.com",
    "role": "organizer",
    "created_at": "2027-01-01T09:00:00.000Z",
    "updated_at": "2027-01-01T09:00:00.000Z"
  }
}
```

​
The password is hashed and is not returned. A previously registered email returns `409`.
​

### 2. Log in

​
**`POST /auth/login`** · Public
​

```json
{
  "email": "sarah@example.com",
  "password": "securePassword123"
}
```

​
**Success: `200 OK`**
​

```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "<JWT_TOKEN>",
    "user": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@example.com",
      "role": "organizer"
    }
  }
}
```

​
An incorrect email or password returns `401` with the same message: `Invalid email or password`.
​

### 3. Create an event

​
**`POST /events`** · Protected: organizer
​

```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "A workshop on TypeScript patterns and modular design.",
  "category": "tech",
  "date": "2027-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.0
}
```

​
**Success: `201 Created`**
​

```json
{
  "success": true,
  "message": "Event created successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "A workshop on TypeScript patterns and modular design.",
    "category": "tech",
    "date": "2027-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2027-01-01T10:30:00.000Z",
    "updated_at": "2027-01-01T10:30:00.000Z"
  }
}
```

​
The organizer ID comes from the token. `available_seats` starts at `total_seats`. An authenticated non-organizer receives `403`.
​

### 4. List or search events

​
**`GET /events`** · Public
​
Optional query parameter: `search` performs a case-insensitive partial match on the title or description. Results are ordered newest first.
​

```http
GET /api/v1/events?search=TypeScript
```

​
**Success: `200 OK`**
​

```json
{
  "success": true,
  "message": "Events retrieved successfully",
  "data": [
    {
      "id": 1,
      "title": "TypeScript Advanced Architecture",
      "description": "A workshop on TypeScript patterns and modular design.",
      "category": "tech",
      "date": "2027-12-10T10:00:00.000Z",
      "location": "Dhaka Tech Hub",
      "total_seats": 50,
      "available_seats": 50,
      "price": "1500.00",
      "organizer_id": 1,
      "created_at": "2027-01-01T10:30:00.000Z",
      "updated_at": "2027-01-01T10:30:00.000Z"
    }
  ]
}
```

​
No matches return `200` with `"data": []`.
​

### 5. Get an event

​
**`GET /events/:id`** · Public
​
**Success: `200 OK`**
​

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Advanced Architecture",
    "description": "A workshop on TypeScript patterns and modular design.",
    "category": "tech",
    "date": "2027-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 50,
    "available_seats": 50,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2027-01-01T10:30:00.000Z",
    "updated_at": "2027-01-01T10:30:00.000Z",
    "organizer": {
      "id": 1,
      "name": "Sarah Connor",
      "email": "sarah@example.com"
    }
  }
}
```

​
An event that does not exist returns `404`.
​

### 6. Update an event

​
**`PATCH /events/:id`** · Protected: organizer who owns the event
​
Updatable fields are `title`, `description`, `category`, `date`, `location`, `total_seats`, and `price`.
​

```json
{
  "title": "TypeScript Masterclass",
  "total_seats": 60
}
```

​
**Success: `200 OK`**
​

```json
{
  "success": true,
  "message": "Event updated successfully",
  "data": {
    "id": 1,
    "title": "TypeScript Masterclass",
    "description": "A workshop on TypeScript patterns and modular design.",
    "category": "tech",
    "date": "2027-12-10T10:00:00.000Z",
    "location": "Dhaka Tech Hub",
    "total_seats": 60,
    "available_seats": 60,
    "price": "1500.00",
    "organizer_id": 1,
    "created_at": "2027-01-01T10:30:00.000Z",
    "updated_at": "2027-01-01T11:00:00.000Z"
  }
}
```

​
The example assumes no tickets have been sold. When capacity changes, available seats are recalculated as `total_seats - confirmed tickets sold`; setting capacity below tickets already sold returns `400`. A price change does not recalculate existing booking totals. A non-owner receives `403`; a missing event returns `404`.
​

### 7. Delete an event

​
**`DELETE /events/:id`** · Protected: organizer who owns the event
​
**Success: `200 OK`**
​

```json
{
  "success": true,
  "message": "Event deleted successfully",
  "data": null
}
```

​
An event with confirmed bookings cannot be deleted (`400`). If deletion is allowed, cancelled bookings for the event are removed by the database's cascade rule. A non-owner receives `403`; a missing event returns `404`.
​

### 8. Book tickets

​
**`POST /bookings`** · Protected: attendee or organizer
​

```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

​
**Success: `201 Created`**
​

```json
{
  "success": true,
  "message": "Tickets booked successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "confirmed",
    "created_at": "2027-01-01T11:15:00.000Z",
    "updated_at": "2027-01-01T11:15:00.000Z"
  }
}
```

​
The API calculates `total_price` from the event price and ticket count and decreases available seats. A missing event returns `404`; booking your own organized event returns `403`; insufficient seats or an event that has already started returns `400`.
​

### 9. List your bookings

​
**`GET /bookings`** · Protected: attendee or organizer
​
Returns the authenticated user's bookings, newest first, including a nested summary of each event.
​
**Success: `200 OK`**
​

```json
{
  "success": true,
  "message": "Bookings retrieved successfully",
  "data": [
    {
      "id": 1,
      "event": {
        "id": 1,
        "title": "TypeScript Masterclass",
        "date": "2027-12-10T10:00:00.000Z",
        "location": "Dhaka Tech Hub"
      },
      "tickets_booked": 2,
      "total_price": "3000.00",
      "status": "confirmed",
      "created_at": "2027-01-01T11:15:00.000Z"
    }
  ]
}
```

​
An empty booking history returns `200` with `"data": []`.
​

### 10. Cancel a booking

​
**`PATCH /bookings/:id/cancel`** · Protected: booking owner
​
No request body is required.
​
**Success: `200 OK`**
​

```json
{
  "success": true,
  "message": "Booking cancelled successfully",
  "data": {
    "id": 1,
    "event_id": 1,
    "attendee_id": 2,
    "tickets_booked": 2,
    "total_price": "3000.00",
    "status": "cancelled",
    "created_at": "2027-01-01T11:15:00.000Z",
    "updated_at": "2027-01-01T12:00:00.000Z"
  }
}
```

​
Cancellation restores the booked seats. The endpoint returns `404` for a missing booking, `403` if it belongs to another user, `409` if already cancelled, and `400` if the event has started.
​

## Project structure

​

```text
EventHive-API/
├── .env.example
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── vercel.json
└── src/
    ├── app.ts                 # Express app and route mounting
    ├── server.ts              # Database initialization and server startup
    ├── config/                # Environment configuration
    ├── db/                    # PostgreSQL pool and table initialization
    ├── middleware/            # Authentication and error handling
    ├── modules/
    │   ├── auth/              # Routes, controller, service, interfaces
    │   ├── event/
    │   └── booking/
    ├── types/
    └── utils/                 # AppError and response helper
```

​
