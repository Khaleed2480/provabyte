// Every error leaves the API as { code, message } with a matching status.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, code = "BadRequest") => new ApiError(400, code, message);
export const unauthorized = (message = "Sign in first.") => new ApiError(401, "Unauthorized", message);
export const forbidden = (message = "You cannot do that.") => new ApiError(403, "Forbidden", message);
export const notFound = (message = "Not found.") => new ApiError(404, "NotFound", message);
export const conflict = (message: string, code = "Conflict") => new ApiError(409, code, message);
export const tooMany = (message: string) => new ApiError(429, "RateLimited", message);
export const upstream = (message: string, code = "StellarUnavailable") => new ApiError(502, code, message);
