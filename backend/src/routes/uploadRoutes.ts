import { Router } from "express";
import { getPresignedUrl } from "../controllers/uploadController.js";
import { authenticate } from "../middleware/authMiddleware.js";

const router = Router();

router.post("/presign", authenticate, getPresignedUrl);

export default router;
