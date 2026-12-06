export interface JwtPayload {
  sub: string;
  email: string;
  accountType: string;
  sessionId: string;
}

export interface AuthenticatedUser {
  userId: string;
  email: string;
  accountType: string;
  sessionId: string;
}
