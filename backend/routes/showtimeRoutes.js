const express = require("express");
const router = express.Router();
const controller = require("../controllers/showtimeController");
const { requireAuth, requireAdmin } = require("../middleware/authMiddleware");

router.get("/", controller.getShowtimes);
router.get("/:id", controller.getShowtimeById);
router.post("/", requireAuth, requireAdmin, controller.createShowtime);
router.put("/:id", requireAuth, requireAdmin, controller.updateShowtime);
router.delete("/:id", requireAuth, requireAdmin, controller.deleteShowtime);

module.exports = router;