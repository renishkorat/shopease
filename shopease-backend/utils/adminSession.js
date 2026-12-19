const DEFAULT_SESSION_MINUTES = 60;

export const getAdminSessionExpiry = () => {
  const minutes = Math.max(
    Number(process.env.ADMIN_SESSION_TTL_MINUTES) || DEFAULT_SESSION_MINUTES,
    1
  );
  return new Date(Date.now() + minutes * 60 * 1000);
};
