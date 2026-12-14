const express = require("express");
const router = express.Router();
const controller = require("../controllers/seatController");
const { requireAuth, requireAdmin } = require("../middleware/authMiddleware");

router.get("/:showtimeId", controller.getBookedSeats);
router.post("/book", requireAuth, requireAdmin, controller.bookSeat);
router.delete("/:id", requireAuth, requireAdmin, controller.cancelSeat);

module.exports = router;