export default function errorHandler(err, req, res, next) {
    // If response has already started, let Express handle it.
    if (res.headersSent) {
        return next(err);
    }

    // Handle malformed JSON requests.
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request"
        });
    }

    // Use a valid error status code, otherwise default to 500.
    const statusCode =
        Number.isInteger(err.statusCode) &&
        err.statusCode >= 400 &&
        err.statusCode <= 599
            ? err.statusCode
            : 500;

    // Never expose internal server error details to clients.
    const message =
        statusCode >= 500
            ? "Internal server error"
            : err.message;

    // Log the actual error for debugging.
    console.error(err);

    return res.status(statusCode).json({
        success: false,
        message
    });
}
