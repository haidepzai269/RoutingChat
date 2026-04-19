import { Router } from "express";
import { getMe, updateMe, searchUserByCode } from "../controllers/userController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/me", authenticate, getMe);
router.patch("/me", authenticate, updateMe);
router.get("/search", authenticate, searchUserByCode);

export default router;
