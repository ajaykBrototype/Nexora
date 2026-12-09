export interface JwtPayload {
  sub: string;
  email: string;
  accountType: "CANDIDATE" | "COMPANY" | "SUPER_ADMIN";
}

export interface AuthenticatedUser {
  userId: string;
  email: string;
  accountType: "CANDIDATE" | "COMPANY" | "SUPER_ADMIN";
}
