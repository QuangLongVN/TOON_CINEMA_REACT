const express = require("express");
const router = express.Router();
const controller = require("../controllers/productController");
const { requireAuth, requireAdmin } = require("../middleware/authMiddleware");

router.get("/", controller.getProducts);
router.get("/:id", controller.getProductById);
router.post("/", requireAuth, requireAdmin, controller.createProduct);
router.put("/:id", requireAuth, requireAdmin, controller.updateProduct);
router.delete("/:id", requireAuth, requireAdmin, controller.deleteProduct);

module.exports = router;