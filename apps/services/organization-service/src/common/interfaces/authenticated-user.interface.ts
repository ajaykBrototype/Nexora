export interface AuthenticatedUser {
  userId: string;
  email: string;
  accountType: string;
  sessionId: string;
}
