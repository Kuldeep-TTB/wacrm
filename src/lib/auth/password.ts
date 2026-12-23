import bcrypt from "bcryptjs";

/** Pure-JS bcrypt — compatible with TinyTyke's bcrypt hashes, Turbopack-safe on Windows. */
export async function verifyPassword(
  password: string,
  hashedPassword: string,
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}
