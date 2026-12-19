export const mapErrorToResponse = (error, fallbackMessage = "Server error") => {
  if (error?.type === "entity.too.large" || error?.status === 413) {
    return {
      status: 413,
      message: "Uploaded payload is too large (max 5MB for images)",
    };
  }

  if (error?.type === "entity.parse.failed" || error instanceof SyntaxError) {
    return {
      status: 400,
      message: "Invalid JSON payload",
    };
  }

  if (error?.name === "ValidationError") {
    const firstMsg = Object.values(error.errors || {})[0]?.message;
    return {
      status: 400,
      message: firstMsg || error.message || "Validation failed",
    };
  }

  if (error?.name === "CastError") {
    return {
      status: 400,
      message: `Invalid ${error.path || "identifier"}`,
    };
  }

  if (error?.code === 11000) {
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0];
    return {
      status: 409,
      message: field
        ? `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`
        : "Duplicate value already exists",
    };
  }

  if (typeof error?.statusCode === "number" && error.statusCode >= 400 && error.statusCode < 600) {
    return {
      status: error.statusCode,
      message: error.message || fallbackMessage,
    };
  }

  if (typeof error?.message === "string" && error.message.startsWith("CORS:")) {
    return {
      status: 403,
      message: error.message,
    };
  }

  return {
    status: 500,
    message:
      process.env.NODE_ENV === "production"
        ? fallbackMessage
        : error?.message || fallbackMessage,
  };
};

export const handleControllerError = (
  res,
  error,
  fallbackMessage = "Server error"
) => {
  const { status, message } = mapErrorToResponse(error, fallbackMessage);
  return res.status(status).json({
    success: false,
    message,
  });
};

export const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, _req, res, _next) => {
  const { status, message } = mapErrorToResponse(err, "Internal server error");
  res.status(status).json({
    success: false,
    message,
  });
};
