import { Router, Request, Response, NextFunction } from "express";
import { NotificationController } from "../controllers/notificationController";

// Fail-closed guard when a caller does not inject Supabase authenticateAdmin middleware.
export const authenticateAdminRoute = (_req: Request, res: Response, _next: NextFunction): void => {
  res.status(503).json({
    error: "Supabase admin authorization middleware is not attached to this route.",
    code: "ADMIN_AUTH_MISCONFIGURED"
  });
};

export const createNotificationRoutes = (customAdminAuth?: (req: Request, res: Response, next: NextFunction) => void): Router => {
  const router = Router();
  const adminAuth = customAdminAuth || authenticateAdminRoute;

  // --- PUBLIC PUSH SUBSCRIPTION ROUTES ---
  router.get("/vapid-public-key", NotificationController.getVapidPublicKey);
  router.post("/subscribe", NotificationController.subscribe);
  router.post("/verify-subscription", NotificationController.verifySubscription);
  router.post("/refresh-token", NotificationController.refreshToken);
  router.delete("/unsubscribe", NotificationController.unsubscribe);
  router.get("/subscriptions", NotificationController.getUserSubscriptions);

  // --- ADMIN & SYSTEM DISPATCH ROUTES ---
  router.post("/admin/send-user", adminAuth, NotificationController.adminSendToUser);
  router.post("/admin/send-multiple", adminAuth, NotificationController.adminSendToMultiple);
  router.post("/admin/send-broadcast", adminAuth, NotificationController.adminSendBroadcast);
  router.post("/admin/send-order", adminAuth, NotificationController.adminSendOrderNotification);
  router.post("/admin/send-otp", adminAuth, NotificationController.adminSendOTPNotification);
  router.post("/admin/send-promotion", adminAuth, NotificationController.adminSendPromotion);
  router.get("/admin/logs", adminAuth, NotificationController.adminGetLogs);

  return router;
};

export default createNotificationRoutes;
