# User profile API

All routes below require `Authorization: Bearer <accessToken>` and use the user ID from the verified JWT.

| Route                   | Body                                                                   | Response                                        |
| ----------------------- | ---------------------------------------------------------------------- | ----------------------------------------------- |
| GET /users/me           | none                                                                   | Public profile                                  |
| GET /auth/me            | none                                                                   | The same public profile, read from the database |
| PATCH /users/me         | `{ "displayName": "Amir" }`, null clears the name                      | Updated public profile                          |
| POST /users/me/password | `{ "currentPassword": "old-password", "newPassword": "new-password" }` | 200 with a success message                      |
| PUT /users/me/avatar    | multipart field `file`                                                 | Updated public profile                          |
| DELETE /users/me/avatar | none                                                                   | Updated public profile with `avatarUrl: null`   |

Public profiles contain exactly `id`, `email`, `displayName`, `avatarUrl`, and `createdAt`. Password hashes and session metadata are never returned. Avatar URLs use the existing StorageService public URL prefix.

PATCH and password bodies are strict Zod objects. Display names share the registration rule: trim, 2 to 100 characters. An empty patch is a no-op. New passwords share registration's 8 to 128 character rule and cannot contain only whitespace. A wrong current password returns 400 with `Current password is incorrect`, preserving the application's login state. The same password returns 400. Concurrent password changes use a conditional update; the losing request receives 409.

Avatar input must be JPEG, PNG or WebP, at most 2 MiB. Both MIME and decoded image format are checked. Files are decoded and converted to JPEG before StorageService saves `avatars/<userId>.jpg`. Unsupported/corrupt images return 400; multipart uploads exceeding the size limit return 413. Animated/multipage input and images above 25 million pixels are rejected. Upload/delete operations for a user are serialized with a database row lock.

## Session version integration with B1

Main did not contain B1's tokenVersion implementation when this branch was created. This branch adds the `token_version` user column (default 0) and `tokenVersion` JWT claim. Login signs the current version and JwtAuthGuard checks it against the database on every protected request, together with the existing revoked-token check.

Changing a password increments the version atomically with the password hash update, revoking other sessions. The current JWT's jti is kept in `password_change_session_id`, so that session remains usable until its existing expiry without a client change. A later password change replaces this exception. Password reset increments the version and clears the exception, revoking all sessions. Legacy JWTs without a version count as version zero. B1 should reuse these fields/checks and avoid adding a second version column or issuing tokens with a different claim name.

## Database and checks

Run the new `UserProfileAndSessions1797030000000` migration before serving these routes. The application already enables `migrationsRun`; manual command: `npm run migration:run`. It adds avatar_path, token_version, and password_change_session_id; rollback removes them.

- `npx vitest run src/users src/auth src/storage`: service, validation, session version and storage unit tests.
- `npm run test:profile:http`: compiles the server and tests real Nest modules, routes, JWT guards, validation, multipart limits and serialization against in-memory repository/storage doubles. No database is required for this check.
- `npm run build` and `npm run lint`.

The HTTP check does not replace running the migration against PostgreSQL. File writes and database commits are separate resources: a database failure after a successful avatar write can leave the file out of sync with its database path.
