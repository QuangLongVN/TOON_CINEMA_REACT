const express = require("express");
const router = express.Router();
const controller = require("../controllers/ticketController");
const { requireAuth, requireAdmin } = require("../middleware/authMiddleware");

router.use(requireAuth);
router.post("/", controller.createTicket);
router.get("/mine", controller.getMyTickets);
router.get("/admin/all", requireAdmin, controller.getAllTicketsAdmin);
router.get("/check/:code", controller.checkMyTicket);
router.patch("/admin/:id/confirm-cash", requireAdmin, controller.confirmCashPayment);
router.get("/admin/pending-bank", requireAdmin, controller.getPendingBankPayments);
router.patch("/admin/:id/confirm-bank", requireAdmin, controller.confirmBankPayment);
router.patch("/admin/:id/reject-bank", requireAdmin, controller.rejectBankPayment);

module.exports = router;
