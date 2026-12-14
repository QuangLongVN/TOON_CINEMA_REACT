const express = require("express");
const authController = require("../controllers/authController");
const { requireAuth, requireAdmin } = require("../middleware/authMiddleware");
const accountController = require("../controllers/accountController");

const router = express.Router();

router.post("/register", authController.register);
router.post("/login", authController.login);
router.post("/google", authController.googleLogin);
router.get("/me", authController.getMe);
router.patch("/profile", requireAuth, accountController.updateProfile);
router.patch("/change-password", requireAuth, accountController.changePassword);
router.patch("/users/:id/role", requireAuth, requireAdmin, authController.updateUserRole);

module.exports = router;