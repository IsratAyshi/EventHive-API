export type Role = "attendee" | "organizer";

export type AuthUser = {
  id: number;
  email: string;
  role: Role;
};
