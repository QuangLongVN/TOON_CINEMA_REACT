const express = require("express");
const router = express.Router();
const controller = require("../controllers/ticketController");
const { requireAuth, requireAdmin } = require("../middleware/authMiddleware");

router.post("/momo/ipn", controller.momoIpn);

router.use(requireAuth);
router.post("/", controller.createTicket);
router.get("/mine", controller.getMyTickets);
router.get("/check/:code", controller.checkMyTicket);
router.patch("/admin/:id/confirm-cash", requireAdmin, controller.confirmCashPayment);

module.exports = router;
