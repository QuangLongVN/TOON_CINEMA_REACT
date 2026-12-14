const express = require("express");
const router = express.Router();
const controller = require("../controllers/roomController");
const { requireAuth, requireAdmin } = require("../middleware/authMiddleware");

router.get("/", controller.getRooms);
router.get("/:id", controller.getRoomById);
router.post("/", requireAuth, requireAdmin, controller.createRoom);
router.put("/:id", requireAuth, requireAdmin, controller.updateRoom);
router.delete("/:id", requireAuth, requireAdmin, controller.deleteRoom);

module.exports = router;